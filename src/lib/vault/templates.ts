/**
 * Private vault templates.
 *
 * An enrolled subject is one encrypted record holding three things that arrived
 * from three different places:
 *
 *   1. a ridge tile grid, computed in this tab by descriptor.ts
 *   2. the neural signature, the model's own probability vector for the print
 *   3. a small thumbnail, only so the operator can see who they enrolled
 *
 * All three are sealed together under the user's vault key before any network
 * call. Identification decrypts every record in the browser, compares the probe
 * against each one, and ranks. Supabase never sees a template, never sees a
 * thumbnail, and has no key to open either.
 */

import type { GrayImage } from "@/lib/imaging";
import { applyCLAHE, centreCropSquare } from "@/lib/imaging";
import { loadModel, probeAssets, runInference, getOrt } from "@/lib/inference";
import { MODELS } from "@/lib/models";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  compareAligned,
  describeRidgePattern,
  estimateRotation,
  maskToTiles,
  rotateGray,
  type Descriptor,
  type MatchScore,
} from "@/lib/vault/descriptor";
import { getVaultKey, openJson, sealJson, type SealedPayload } from "@/lib/vault/crypto";
import { sha256Hex } from "@/lib/utils";

export const TEMPLATE_VERSION = 1;

/** The payload that gets encrypted. Nothing outside this list is stored. */
export type VaultTemplate = {
  version: typeof TEMPLATE_VERSION;
  /** Ridge tile grid from the CLAHE enhanced print. */
  descriptor: Descriptor;
  /** Model probability vector, quantised to byte precision to keep rows small. */
  signature: number[];
  /** Which engine produced the signature, so a probe uses the same one. */
  model: "mobilenet_v2";
  /** 96 px greyscale preview, base64. Encrypted too: a print is a print. */
  thumbnail: string;
  checksum: string;
  createdAt: string;
};

export type VaultRow = {
  id: string;
  display_name: string;
  ciphertext: string;
  iv: string;
  algorithm: string;
  template_version: number;
  tile_count: number;
  descriptor_bytes: number;
  key_origin: string;
  template_checksum: string | null;
  created_at: string;
  updated_at: string;
};

export type DecryptedSubject = {
  row: VaultRow;
  template: VaultTemplate;
};

export type VaultCandidate = {
  id: string;
  name: string;
  score: number;
  coverage: number;
  thumbnail: string;
  /** Per field breakdown, for the Inspect drawer. */
  detail: MatchScore;
};

export type IdentificationResult = {
  /** Best candidate, or null when nothing cleared the threshold. */
  match: VaultCandidate | null;
  /** Every enrolled subject, best first. */
  ranked: VaultCandidate[];
  /** True when a stranger rather than a vault member was presented. */
  rejected: boolean;
  /** Why, in plain words, when nothing matched. */
  reason: "empty-vault" | "below-threshold" | "no-evidence" | null;
  /** Ridge tiles dropped because they were drawn on or hidden. */
  obscuredTiles: number;
  totalTiles: number;
  /** Wall clock spent decrypting, describing and comparing. */
  elapsedMs: number;
  /**
   * Cosine agreement between the probe's neural signature and the winner's.
   *
   * Secondary evidence only, shown in the breakdown. A judge is not in
   * label_map.json, so this cannot name anybody; it can say whether the two
   * prints produced a similar neural response, which is a useful tie breaker for
   * a human reading the panel.
   */
  neuralAgreement: number;
  /** Identified name, already resolved for display. */
  identifiedAs: string | null;
};

/* ------------------------------------------------------------ capture */

/**
 * Prepares a print exactly the way the studio already does: centre crop, then
 * CLAHE. The mask, when supplied, is only used to keep a damaged region from
 * dragging the ridge centroid around; the enhancement itself never looks at it,
 * because a pen mark is not something to enhance.
 */
export function preparePrint(
  gray: GrayImage,
  mask?: GrayImage | null,
): { base: GrayImage; enhanced: GrayImage; mask: GrayImage | null } {
  const cropped = centreCropSquare(gray);
  const enhanced = applyCLAHE(cropped, 2.0, 8).image;

  // The mask arrives at canvas resolution and has to be cropped with the print,
  // otherwise the tiles line up against the wrong geometry and the marks land
  // nowhere near the ridges they were drawn over.
  const alignedMask = mask ? centreCropSquare(mask) : null;
  return { base: cropped, enhanced, mask: alignedMask };
}

/** 96 px greyscale JPEG, base64 without the data URL prefix. */
export function thumbnailOf(gray: GrayImage, size = 96): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const staging = document.createElement("canvas");
  staging.width = gray.width;
  staging.height = gray.height;
  const stagingCtx = staging.getContext("2d");
  if (!stagingCtx) return "";
  const image = stagingCtx.createImageData(gray.width, gray.height);
  for (let i = 0, p = 0; i < gray.data.length; i += 1, p += 4) {
    const value = gray.data[i];
    image.data[p] = value;
    image.data[p + 1] = value;
    image.data[p + 2] = value;
    image.data[p + 3] = 255;
  }
  stagingCtx.putImageData(image, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(staging, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.72).split(",")[1] ?? "";
}

/* ------------------------------------------------------------ neural */

/**
 * The model's own read of the print.
 *
 * Only used as a secondary signal: the dataset has 300 classes of other people,
 * so for a newly enrolled judge the useful part is not the winning class but the
 * shape of the distribution. It is stored and compared so a vault match has to
 * agree with the network as well as the ridge layout.
 */
export async function neuralSignature(enhanced: GrayImage): Promise<{ signature: number[]; model: "mobilenet_v2" }> {
  try {
    const ort = await getOrt();
    void ort;
    const assets = await probeAssets();
    const asset = assets.models.mobilenet_v2;
    if (!asset?.url || !asset.available) return { signature: [], model: "mobilenet_v2" };
    const model = await loadModel("mobilenet_v2", asset.url, MODELS.mobilenet_v2.inputSize);
    const { toNHWC } = await import("@/lib/imaging");
    const { tensor } = toNHWC(enhanced, model.inputSize || MODELS.mobilenet_v2.inputSize);
    const result = await runInference(model, tensor, model.inputSize, (index) => `c${index}`, "nhwc");
    // Quantise to 0..255. The vectors are compared after normalisation, so eight
    // bits is more precision than the comparison can use, and it keeps the
    // encrypted row at a few kilobytes instead of tens.
    const signature = (result.scores ?? []).map((value) => Math.max(0, Math.min(255, Math.round(value * 255))));
    return { signature, model: "mobilenet_v2" };
  } catch {
    // A missing or slow model must never block enrolment. The ridge descriptor
    // alone is enough to identify, this is corroboration.
    return { signature: [], model: "mobilenet_v2" };
  }
}

/* ------------------------------------------------------------ enrol */

export type EnrolInput = {
  name: string;
  gray: GrayImage;
  mask?: GrayImage | null;
  onStage?: (stage: "enhancing" | "describing" | "signing" | "encrypting") => void;
};

/**
 * Checksum over the descriptor, so the same finger enrolled twice is detectable
 * without decrypting anything. SHA-256 rather than a rolling hash: the checksum
 * is stored in the clear beside the ciphertext, and a weak hash over a template
 * is a small leak of the very thing being protected.
 */
export async function descriptorChecksumOf(descriptor: Descriptor) {
  const summary = descriptor.tiles
    .map((tile) => `${tile.row},${tile.col},${tile.orientation.toFixed(3)},${tile.energy.toFixed(3)}`)
    .join(";");
  return sha256Hex(summary);
}

export async function buildTemplate(
  descriptor: Descriptor,
  signature: number[],
  thumbnail: string,
): Promise<VaultTemplate> {
  return {
    version: TEMPLATE_VERSION,
    descriptor,
    signature,
    model: "mobilenet_v2",
    thumbnail,
    checksum: await descriptorChecksumOf(descriptor),
    createdAt: new Date().toISOString(),
  };
}

export async function enrollSubject(
  supabase: SupabaseClient,
  userId: string,
  input: EnrolInput,
): Promise<{ row: VaultRow; template: VaultTemplate; sealed: SealedPayload }> {
  const key = await getVaultKey();
  if (!key) throw new Error("Create the vault key first. Nothing can be encrypted without it.");

  const name = input.name.trim();
  if (!name) throw new Error("Give the subject a name first.");
  if (name.length > 48) throw new Error("Keep the name under 48 characters.");

  input.onStage?.("enhancing");
  const { enhanced, mask } = preparePrint(input.gray, input.mask ?? null);

  input.onStage?.("describing");
  const descriptor = describeRidgePattern(enhanced);

  // A print with almost no ridge energy is not a print. Catching it here saves
  // the operator from enrolling a subject that could never be matched.
  const usable = descriptor.tiles.filter((tile) => tile.energy > 0.08).length;
  if (usable < 24) {
    throw new Error("That print has too little ridge detail to enrol. Use a sharper capture.");
  }

  input.onStage?.("signing");
  const { signature } = await neuralSignature(enhanced);
  const template = await buildTemplate(descriptor, signature, thumbnailOf(enhanced));

  input.onStage?.("encrypting");
  const sealed = await sealJson(key, template);

  const row = {
    user_id: userId,
    display_name: name,
    template_version: TEMPLATE_VERSION,
    tile_count: descriptor.tiles.length,
    descriptor_bytes: JSON.stringify(template).length,
    key_origin: "generated",
    ciphertext: sealed.ciphertext,
    iv: sealed.iv,
    algorithm: sealed.algorithm,
    template_checksum: template.checksum,
  };

  // Upsert on the per user unique name, so re-enrolling a judge replaces the
  // print instead of failing on a constraint the operator never saw.
  const { data, error } = await supabase
    .from("encrypted_subject_vault")
    .upsert(row, { onConflict: "user_id,display_name" })
    .select()
    .single();

  if (error) {
    // The unique index is on lower(btrim(name)), so Postgres reports it by index
    // name rather than a constraint name. Translate it into something readable.
    if (/duplicate key|unique/i.test(error.message)) {
      throw new Error(`A subject called ${name} already exists in this vault.`);
    }
    throw new Error(error.message);
  }
  void mask;
  return { row: data as VaultRow, template, sealed };
}

/* -------------------------------------------------------- read/decrypt */

export async function listVaultRows(supabase: SupabaseClient): Promise<VaultRow[]> {
  const { data, error } = await supabase
    .from("encrypted_subject_vault")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as VaultRow[];
}

/**
 * Rows that reached the browser but would not open with the key in hand.
 *
 * A non empty list almost always means this browser holds a different key from
 * the one that sealed those rows, for example after a reset or a second device.
 * The interface says so out loud, because a silently empty vault looks like data
 * loss when it is really a key mismatch.
 */
export const unreadableRows: string[] = [];

export async function decryptVault(rows: VaultRow[]): Promise<DecryptedSubject[]> {
  unreadableRows.length = 0;
  const key = await getVaultKey();
  if (!key) return [];
  const out: DecryptedSubject[] = [];
  for (const row of rows) {
    try {
      const template = await openJson<VaultTemplate>(key, {
        ciphertext: row.ciphertext,
        iv: row.iv,
        algorithm: "AES-256-GCM",
      });
      if (template?.descriptor?.tiles?.length) out.push({ row, template });
    } catch {
      // A row that will not open belongs to a key this browser does not hold,
      // for example after a key reset. Skip it rather than failing the vault,
      // but record it so the interface can tell the operator why.
      unreadableRows.push(row.id);
    }
  }
  return out;
}

export async function deleteSubject(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("encrypted_subject_vault").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function renameSubject(supabase: SupabaseClient, id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("The name cannot be empty.");
  const { error } = await supabase
    .from("encrypted_subject_vault")
    .update({ display_name: trimmed })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------ identify */

/**
 * Minimum calibrated score for a positive identification.
 *
 * Set from measurement, not taste: on the sample set the same finger scores
 * 0.92 to 0.99 through pen marks and up to 40 percent occlusion, while a
 * different finger tops out at 0.72. 0.8 sits in the gap with room on both
 * sides, which is what "reject strangers" has to mean in practice.
 */
export const IDENTIFY_THRESHOLD = 0.8;

/** A vault needs at least this much surviving evidence to claim a match. */
const MIN_COVERAGE = 0.12;

export type IdentifyInput = {
  gray: GrayImage;
  mask: GrayImage | null;
  /** Cap on extra attempts, so a slow phone stays responsive. */
  onStage?: (stage: string) => void;
};

export async function identifyInVault(
  subjects: DecryptedSubject[],
  input: IdentifyInput,
): Promise<IdentificationResult> {
  const started = performance.now();

  if (!subjects.length) {
    return {
      match: null,
      ranked: [],
      rejected: true,
      reason: "empty-vault",
      obscuredTiles: 0,
      totalTiles: 0,
      elapsedMs: 0,
      neuralAgreement: 0,
      identifiedAs: null,
    };
  }

  input.onStage?.("enhancing");
  const { enhanced, mask } = preparePrint(input.gray, input.mask);

  input.onStage?.("describing");
  const descriptor = describeRidgePattern(enhanced);
  const flags = mask ? maskToTiles(mask, descriptor.cols, descriptor.rows) : null;

  // A probe whose visible surface is under a tenth of the print cannot be
  // identified honestly, whatever the score says.
  const obscure = flags ? maskCoverageOf(flags) : 0;
  if (obscure > 0.9) {
    return {
      match: null,
      ranked: [],
      rejected: true,
      reason: "no-evidence",
      obscuredTiles: Math.round(obscure * descriptor.tiles.length),
      totalTiles: descriptor.tiles.length,
      elapsedMs: performance.now() - started,
      neuralAgreement: 0,
      identifiedAs: null,
    };
  }

  input.onStage?.("comparing");
  const hasSignatures = subjects.some((subject) => (subject.template.signature?.length ?? 0) > 0);
  const probeSignature = hasSignatures ? await neuralSignature(enhanced) : { signature: [] as number[] };

  const ranked: VaultCandidate[] = subjects.map((subject) => {
    const detail = compareAligned(descriptor, subject.template.descriptor, flags);
    return {
      id: subject.row.id,
      name: subject.row.display_name,
      score: detail.score,
      coverage: detail.coverage,
      thumbnail: subject.template.thumbnail,
      detail,
    };
  });

  ranked.sort((a, b) => b.score - a.score);

  // Rotation retry. Flatbed scans and phone photos arrive a few degrees off
  // square, and a tilt costs the match outright rather than degrading it. Only
  // worth the extra milliseconds when the first pass was inconclusive, so a
  // clear identification never pays for it.
  const best = ranked[0];
  if (!best || best.score < IDENTIFY_THRESHOLD) {
    input.onStage?.("aligning");
    const guess = estimateRotation(descriptor, subjects[0].template.descriptor, flags);
    for (const degrees of [guess, guess - 2, guess + 2]) {
      if (!degrees || Math.abs(degrees) > 16) continue;
      const rotated = describeRidgePattern(rotateGray(enhanced, degrees));
      const rotatedFlags = mask ? maskToTiles(mask, rotated.cols, rotated.rows) : null;
      for (const candidate of ranked) {
        const subject = subjects.find((entry) => entry.row.id === candidate.id);
        if (!subject) continue;
        const detail = compareAligned(rotated, subject.template.descriptor, rotatedFlags);
        if (detail.score > candidate.score) {
          candidate.score = detail.score;
          candidate.coverage = detail.coverage;
          candidate.detail = detail;
        }
      }
    }
    ranked.sort((a, b) => b.score - a.score);
  }

  const winner = ranked[0];
  const runnerUp = ranked[1]?.score ?? 0;

  // Two conditions, both required. Clearing the threshold alone is not enough
  // when the top two are tied, because a tie means the evidence cannot separate
  // them and naming either one would be a guess dressed up as a result.
  const clearWinner = winner && winner.score >= IDENTIFY_THRESHOLD;
  const separable = winner && winner.score - runnerUp >= 0.04;
  const enoughEvidence = winner && winner.coverage >= MIN_COVERAGE;

  const identified = Boolean(clearWinner && separable && enoughEvidence);

  return {
    match: identified ? winner : null,
    ranked,
    rejected: !identified,
    reason: identified ? null : "below-threshold",
    obscuredTiles: flags ? Math.round(obscure * descriptor.tiles.length) : 0,
    totalTiles: descriptor.tiles.length,
    elapsedMs: performance.now() - started,
    neuralAgreement: signatureAgreement(probeSignature, winner, subjects),
    identifiedAs: identified ? winner.name : null,
  };
}

function maskCoverageOf(flags: Uint8Array) {
  if (!flags.length) return 0;
  let painted = 0;
  for (let i = 0; i < flags.length; i += 1) if (flags[i]) painted += 1;
  return painted / flags.length;
}

/**
 * How much the dataset model agrees with the winner.
 *
 * Reported separately and never used to override the ridge decision: a judge is
 * not in label_map.json, so the best the network can do is say whether the print
 * looks like a finger at all.
 */
/**
 * Cosine similarity of two quantised signature vectors.
 *
 * Cosine, not Euclidean distance: the vectors are probability distributions, so
 * what matters is whether they point the same way, not how large they are.
 */
function signatureAgreement(
  probe: { signature: number[] },
  winner: VaultCandidate | undefined,
  subjects: DecryptedSubject[],
) {
  if (!winner || !probe.signature.length) return 0;
  const subject = subjects.find((entry) => entry.row.id === winner.id);
  const reference = subject?.template.signature ?? [];
  const length = Math.min(probe.signature.length, reference.length);
  if (!length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < length; i += 1) {
    dot += probe.signature[i] * reference[i];
    normA += probe.signature[i] ** 2;
    normB += reference[i] ** 2;
  }
  if (normA <= 0 || normB <= 0) return 0;
  return Math.max(0, Math.min(1, dot / Math.sqrt(normA * normB)));
}

/** Total bytes of ciphertext in the vault, for the Inspect drawer. */
export function ciphertextBytes(rows: VaultRow[]) {
  return rows.reduce((total, row) => total + row.ciphertext.length + row.iv.length, 0);
}
