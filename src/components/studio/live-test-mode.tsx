"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Eye, Fingerprint, KeyRound, ShieldCheck, UserRound, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { useCopy } from "@/components/theme/language-provider";
import { VaultWorkspace } from "@/components/vault/vault-workspace";
import { CapturePanel } from "@/components/studio/capture-panel";
import { HandReveal } from "@/components/studio/hand-reveal";
import { playMatchChime, playRejectThud } from "@/lib/acoustics";
import { DamageCanvas, type DamageSnapshot, type DamageTool } from "@/components/vault/damage-canvas";
import { JudgeComparison } from "@/components/vault/judge-comparison";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { useScanner } from "@/hooks/use-scanner";
import { applyCLAHE, type GrayImage } from "@/lib/imaging";
import { buildTemplate, identifyInVault, neuralSignature, preparePrint, thumbnailOf, type DecryptedSubject, type IdentificationResult, type VaultRow } from "@/lib/vault/templates";
import { describeRidgePattern } from "@/lib/vault/descriptor";
import { openJson, sealJson, type SealedPayload } from "@/lib/vault/crypto";
import { cn } from "@/lib/utils";

const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;
type Finger = (typeof FINGERS)[number];
type LocalProfile = { row: VaultRow; sealed: SealedPayload; finger: Finger; source: GrayImage };

export function LiveTestMode({ onExit }: { onExit: () => void }) {
  const { user } = useAuth();
  const { simple } = useCopy();
  if (user) {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        <LiveStageRail stage={2} simple={simple} />
        <div className="my-4 rounded-xl border border-good/30 bg-good/[0.05] p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mono-label text-good">{simple ? "Your account vault" : "Account-linked encrypted test"}</p>
              <p className="mt-1 text-[11.5px] text-ink-muted">{simple ? "The browser locks each saved print before your account stores it." : "Clean profiles are sealed in your browser before encrypted rows reach your account vault."}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onExit}>{simple ? "Scanner tools" : "Full Workbench"}</Button>
          </div>
        </div>
        <VaultWorkspace />
      </div>
    );
  }
  return <LocalTestSession onExit={onExit} simple={simple} />;
}

function LocalTestSession({ onExit, simple }: { onExit: () => void; simple: boolean }) {
  const scanner = useScanner();
  const [stage, setStage] = React.useState<1 | 2 | 3>(1);
  const [key, setKey] = React.useState<CryptoKey | null>(null);
  const [profiles, setProfiles] = React.useState<LocalProfile[]>([]);
  const [finger, setFinger] = React.useState<Finger>("Index");
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [probe, setProbe] = React.useState<GrayImage | null>(null);
  const [probeLabel, setProbeLabel] = React.useState("");
  const [damage, setDamage] = React.useState<DamageSnapshot | null>(null);
  const [tool, setTool] = React.useState<DamageTool>("pen");
  const [result, setResult] = React.useState<IdentificationResult | null>(null);
  const [inspect, setInspect] = React.useState(false);
  const [identifiedCount, setIdentifiedCount] = React.useState(0);
  const [attempts, setAttempts] = React.useState(0);
  const [totalMs, setTotalMs] = React.useState(0);
  const [fingerprint, setFingerprint] = React.useState<GrayImage | null>(null);
  const [reveal, setReveal] = React.useState(false);
  const revealTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (revealTimer.current) clearTimeout(revealTimer.current); }, []);

  const createKey = React.useCallback(async () => {
    if (key) return key;
    const next = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    setKey(next);
    return next;
  }, [key]);

  async function enrollClean() {
    const gray = scanner.cropped;
    const label = name.trim();
    if (!gray || !label || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const vaultKey = await createKey();
      const { enhanced } = preparePrint(gray);
      const descriptor = describeRidgePattern(enhanced);
      const signature = await neuralSignature(enhanced);
      const template = await buildTemplate(descriptor, signature.signature, thumbnailOf(enhanced));
      const sealed = await sealJson(vaultKey, template);
      const createdAt = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        display_name: label,
        ciphertext: sealed.ciphertext,
        iv: sealed.iv,
        algorithm: sealed.algorithm,
        template_version: template.version,
        tile_count: descriptor.tiles.length,
        descriptor_bytes: JSON.stringify(template).length,
        key_origin: "ephemeral-memory",
        template_checksum: template.checksum,
        created_at: createdAt,
        updated_at: createdAt,
      } as VaultRow;
      setProfiles((current) => [...current, { row, sealed, finger, source: gray }]);
      setFingerprint(gray);
      setReveal(false);
      if (revealTimer.current) clearTimeout(revealTimer.current);
      revealTimer.current = setTimeout(() => setReveal(true), 2250);
      setName("");
      setNotice(`${label} sealed in this tab. This guest session is cleared when the tab closes.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The print could not be sealed.");
    } finally {
      setBusy(false);
    }
  }

  async function identifyProbe() {
    if (!probe || !key || !profiles.length || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const subjects: DecryptedSubject[] = await Promise.all(profiles.map(async (profile) => ({
        row: profile.row,
        template: await openJson(key, profile.sealed),
      })));
      const found = await identifyInVault(subjects, { gray: probe, mask: damage?.mask ?? null });
      if (found.rejected) playRejectThud(); else playMatchChime();
      setResult(found);
      setAttempts((current) => current + 1);
      setTotalMs((current) => current + found.elapsedMs);
      if (!found.rejected) setIdentifiedCount((current) => current + 1);
      setStage(3);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The local comparison could not run.");
    } finally {
      setBusy(false);
    }
  }

  function downloadReceipt() {
    if (!result) return;
    const receipt = {
      format: "retraced-local-session-receipt-v1",
      createdAt: new Date().toISOString(),
      result: result.rejected ? "No enrolled match below safety threshold" : "Match confirmed",
      identifiedAs: result.identifiedAs,
      ranked: result.ranked.map(({ name: subject, score, coverage }) => ({ subject, score, coverage })),
      elapsedMs: Number(result.elapsedMs.toFixed(2)),
      obscuredTiles: result.obscuredTiles,
      totalTiles: result.totalTiles,
      rawImageIncluded: false,
      note: "Guest session receipt. Profiles and biometric templates were held in memory and not uploaded.",
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" }));
    link.download = `retraced-local-receipt-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const currentGray = scanner.cropped;
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-5 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mono-label flex items-center gap-1.5 text-scan"><Fingerprint className="h-3 w-3" /> {simple ? "fingerprint test" : "guided live test"}</p>
          <h1 className="mt-1 font-display text-[clamp(1.6rem,3vw,2.4rem)] font-semibold text-ink">{simple ? "Save a print, mark it, then see who it matches." : "Clean enroll, damaged test, blind reveal."}</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-muted">{simple ? "Guest profiles are locked in this tab. The image and template are not sent to a server." : "A guest session seals profiles with a temporary in-memory key. No image or template is sent to a server."}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onExit}>{simple ? "Scanner tools" : "Full Workbench"}</Button>
      </div>

      <div className="mb-3 rounded-xl border border-warn/35 bg-warn/[0.05] p-3">
        <p className="flex items-center gap-2 text-[11.5px] text-ink-muted"><UserRound className="h-4 w-4 shrink-0 text-warn" />
          {simple ? "Local session. Saved profiles stay in this tab and go away when it closes." : "Local Session Test. Profiles stay in this tab and are cleared when it closes."} <Link href="/login?next=%2Fstudio%3Fmode%3Dlive-test" className="font-medium text-scan underline underline-offset-2">{simple ? "Sign in to make an account vault for new prints." : "Sign in to create an account vault and enroll new encrypted profiles."}</Link>
        </p>
      </div>

      <LiveStageRail stage={stage} simple={simple} />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
        <section className="card-surface top-light p-3.5 sm:p-4">
          {stage === 1 ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div><p className="mono-label">{simple ? "step 1, save a clean print" : "stage 1, clean enrollment"}</p><h2 className="mt-1 font-display text-[18px] font-medium text-ink">{simple ? "Save a clear print" : "Save a normal print"}</h2></div>
                <Badge tone="good"><ShieldCheck className="h-3 w-3" />AES-256-GCM locked</Badge>
              </div>
              <div className="mt-3"><CapturePanel scanner={scanner} /></div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[160px_1fr]">
                <FingerTarget selected={finger} onSelect={setFinger} />
                <div>
                  <label className="block"><span className="mono-label">subject label</span><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Judge 1" maxLength={48} className="mt-1" /></label>
                  <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">Selected finger: {finger}</p>
                  <Button type="button" variant="scan" size="sm" className="mt-3 w-full" disabled={!currentGray || !name.trim() || busy} onClick={() => void enrollClean()}>
                    <KeyRound className="h-3.5 w-3.5" />{busy ? "Sealing profile" : "Enroll clean fingerprint"}
                  </Button>
                </div>
              </div>
              {fingerprint ? <p className="mt-3 rounded-lg border border-scan/30 bg-scan/[0.05] p-2 font-mono text-[10px] text-scan">{reveal ? simple ? "Ridge reveal complete" : "Optical ridge sweep complete" : simple ? "Print kept on this device" : "Capture held locally"}</p> : null}
              {notice ? <p className="mt-2 text-[10.5px] text-ink-muted" role="status">{notice}</p> : null}
              {profiles.length ? <Button type="button" variant="outline" size="sm" className="mt-3 w-full" onClick={() => setStage(2)}>{simple ? "Next: mark a print" : "Continue to damaged test"}</Button> : null}
            </>
          ) : null}

          {stage === 2 ? (
            <>
              <p className="mono-label">{simple ? "step 2, add damage" : "stage 2, damaged test"}</p>
              <h2 className="mt-1 font-display text-[18px] font-medium text-ink">{simple ? "Mark a print to test" : "Choose a probe and add damage"}</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{simple ? "Load a marked print or use a saved clean print. Covered areas are left out of the match." : "Load a physically marked print or use a clean profile as a local canvas test. Damage masks are excluded from ridge scoring."}</p>
              <div className="mt-3"><CapturePanel scanner={scanner} /></div>
              <Button type="button" size="sm" variant="outline" className="mt-2" disabled={!currentGray} onClick={() => { setProbe(currentGray); setProbeLabel(scanner.sourceLabel); setDamage(null); setResult(null); }}>
                Use loaded print as test probe
              </Button>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profiles.map((profile) => <button key={profile.row.id} type="button" onClick={() => { setProbe(profile.source); setProbeLabel(`${profile.row.display_name} clean profile`); setDamage(null); setResult(null); }} className="rounded-full border border-line px-3 py-2 font-mono text-[10px] text-ink-muted hover:border-scan/50 hover:text-ink">Load {profile.row.display_name}</button>)}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={simple ? "Choose how to mark the print" : "Damage tool"}>
                {(["pen", "hide", "smudge", "erase"] as const).map((item) => <button key={item} type="button" aria-pressed={tool === item} onClick={() => setTool(item)} className={cn("min-h-10 rounded-full border px-3 font-mono text-[9px] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan", tool === item ? "border-scan/50 bg-scan/10 text-scan" : "border-line text-ink-muted")}>{item === "pen" ? simple ? "Pen marks" : "Pen marks" : item === "hide" ? simple ? "Cover" : "Hide blocks" : item === "smudge" ? simple ? "Blur" : "Smudge blur" : simple ? "Erase" : "Erase"}</button>)}
              </div>
              <div className="mt-3"><DamageCanvas gray={probe} tool={tool} brush={12} onChange={setDamage} /></div>
              <p className="mt-1 font-mono text-[10px] text-ink-muted" aria-live="polite">Obstructed area: {((damage?.obstructed ?? 0) * 100).toFixed(1)}%</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Button type="button" variant="outline" size="sm" disabled={!probe || profiles.length === 0} onClick={() => void identifyProbe()}>{simple ? "Check the marked print" : "Identify Damaged Print Against Account Vault"}</Button>
                <Button type="button" variant="subtle" size="sm" onClick={() => setStage(1)}>{simple ? "Save another clean print" : "Add another clean profile"}</Button>
              </div>
            </>
          ) : null}

          {stage === 3 && result ? (
            <>
              <p className="mono-label">{simple ? "step 3, see the result" : "stage 3, blind reveal"}</p>
              <h2 className={cn("mt-1 font-display text-[clamp(1.4rem,3vw,2rem)] font-semibold", result.rejected ? "text-warn" : "text-good")}>
                {result.rejected ? (simple ? "No saved print passed the safety check" : "No Enrolled Match (Below Safety Threshold)") : simple ? `Match found: ${result.identifiedAs}` : `Match Confirmed: ${result.identifiedAs}`}
              </h2>
              <p className="mt-2 text-[11.5px] text-ink-muted">{result.obscuredTiles} of {result.totalTiles} ridge tiles were downweighted or excluded. Elapsed comparison: {result.elapsedMs.toFixed(2)} ms.</p>
              <div className="mt-3"><JudgeComparison raw={probe} enhanced={probe ? applyCLAHE(probe, 2.4, 8).image : null} mask={damage?.mask ?? null} result={result} name={result.identifiedAs} /></div>
              <div className="mt-3 rounded-xl border border-line bg-surface/40 p-3">
                <div className="flex items-center justify-between"><h3 className="mono-label">{simple ? "Saved prints ranked" : "ranked local vault leaderboard"}</h3><Badge>{result.ranked.length} profiles</Badge></div>
                <ol className="mt-2 space-y-2">{result.ranked.map((entry, index) => <li key={entry.id} className="grid grid-cols-[25px_1fr_auto] items-center gap-2"><span className="font-mono text-[10px] text-ink-faint">{String(index + 1).padStart(2, "0")}</span><span className="truncate text-[12px] text-ink">{entry.name}</span><span className="font-mono text-[11px] tabular text-scan">{entry.score.toFixed(3)}</span></li>)}</ol>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="scan" onClick={() => { setProbe(null); setDamage(null); setResult(null); setStage(2); }}>{simple ? "Try another print" : "Test another damaged print"}</Button>
                <Button type="button" size="sm" variant="outline" onClick={downloadReceipt}>{simple ? "Save test record" : "Download forensic receipt"}</Button>
                <Dialog.Root open={inspect} onOpenChange={setInspect}>
                  <Dialog.Trigger asChild><Button type="button" size="sm" variant="subtle"><Eye className="h-3.5 w-3.5" />{simple ? "View locked data" : "Inspect ciphertext proof"}</Button></Dialog.Trigger>
                  <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[90] bg-canvas/75" /><Dialog.Content className="fixed left-1/2 top-1/2 z-[91] w-[min(92vw,620px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line-strong bg-canvas p-4 shadow-2xl"><div className="flex justify-between"><div><Dialog.Title className="font-display text-lg text-ink">{simple ? "Locked data proof" : "Ciphertext proof"}</Dialog.Title><Dialog.Description className="text-[11px] text-ink-muted">{simple ? "Locked print patterns stay in this browser memory." : "Encrypted bytes held in this browser memory only."}</Dialog.Description></div><Dialog.Close asChild><button type="button" aria-label={simple ? "Close locked data proof" : "Close ciphertext proof"} className="p-2 text-ink-muted"><X className="h-4 w-4" /></button></Dialog.Close></div><pre className="mt-3 max-h-64 overflow-auto rounded-lg border border-line bg-canvas-deep p-3 font-mono text-[9px] leading-relaxed text-ink-muted">{profiles.map((profile) => `${profile.row.display_name}\n${profile.sealed.algorithm}\nIV ${profile.sealed.iv}\n${profile.sealed.ciphertext.slice(0, 100)}…`).join("\n\n")}</pre></Dialog.Content></Dialog.Portal>
                </Dialog.Root>
              </div>
            </>
          ) : null}
        </section>

        <aside className="space-y-3">
          <div className="card-surface p-3.5">
            <div className="flex items-center justify-between"><p className="mono-label">{simple ? "Saved locked prints" : "encrypted profiles ready"}</p><Badge tone="good">{profiles.length} enrolled</Badge></div>
            {profiles.length ? <ul className="mt-2 space-y-1.5">{profiles.map((profile) => <li key={profile.row.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface/30 px-2.5 py-2"><Check className="h-3.5 w-3.5 text-good" /><span className="min-w-0 flex-1 truncate text-[11px] text-ink">{profile.row.display_name}</span><span className="font-mono text-[8px] text-ink-faint">{profile.finger}</span><span className="font-mono text-[8px] uppercase text-good">locked</span></li>)}</ul> : <p className="mt-2 text-[11px] text-ink-faint">{simple ? "Save a clean print to start." : "Save one clean print to start the local session."}</p>}
          </div>
          <div className="card-surface p-3.5"><p className="mono-label">{simple ? "Test count" : "session challenge tally"}</p><p className="mt-1 font-mono text-[15px] tabular text-ink">{identifiedCount} / {attempts} identified</p><p className="mt-1 font-mono text-[9px] text-ink-faint">Average {attempts ? (totalMs / attempts).toFixed(1) : "0.0"} ms · 0 raw bytes uploaded</p></div>
          <HandTarget selected={finger} />
          <div className="card-surface p-3"><p className="mono-label">{simple ? "Print reveal" : "optical beam reveal"}</p><HandReveal gray={fingerprint} phase={fingerprint ? reveal ? "settled" : "scanning" : "empty"} label={fingerprint ? `${finger} ${simple ? "finger" : "fingerprint"}` : simple ? "waiting for a print" : "waiting for a clean print"} /></div>
          {simple ? <p className="rounded-xl border border-line bg-surface/30 p-3 text-[11px] leading-relaxed text-ink-muted">The saved print is locked with a key in this tab. Close the tab and the guest profiles are gone.</p> : null}
        </aside>
      </div>
    </div>
  );
}

function LiveStageRail({ stage, simple = false }: { stage: 1 | 2 | 3; simple?: boolean }) {
  const labels = simple ? ["Save a clean print", "Add damage", "See the match"] : ["Scan and save clean", "Damage the probe", "Reveal the match"];
  return <ol className="grid grid-cols-3 gap-2" aria-label={simple ? "Three fingerprint test steps" : "Live test stages"}>{labels.map((label, index) => <li key={label} className={cn("rounded-xl border px-2.5 py-2 text-center font-mono text-[9px] uppercase tracking-[0.08em]", index + 1 === stage ? "border-scan/50 bg-scan/[0.07] text-scan" : index + 1 < stage ? "border-good/30 text-good" : "border-line text-ink-faint")}>{String(index + 1).padStart(2, "0")} · {label}</li>)}</ol>;
}

function FingerTarget({ selected, onSelect }: { selected: Finger; onSelect: (finger: Finger) => void }) {
  const positions = ["left-[17%] top-[50%]", "left-[38%] top-[16%]", "left-[52%] top-[9%]", "left-[66%] top-[19%]", "left-[80%] top-[37%]"];
  return <div className="relative mx-auto h-36 w-32 rounded-xl border border-line bg-canvas-deep/35" aria-label="Choose finger">
    <svg viewBox="0 0 120 140" className="absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]" aria-hidden="true"><path d="M35 78V41q0-9 8-9t8 9v23V24q0-10 8-10t8 10v39V32q0-9 8-9t8 9v44V43q0-8 8-8t8 8v39q0 16-10 26l-9 12H47l-11-16q-9-12-18-22-5-6 0-11t12 1z" fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="2" /></svg>
    {FINGERS.map((item, index) => <button key={item} type="button" aria-label={`${item} finger`} aria-pressed={selected === item} onClick={() => onSelect(item)} className={cn("absolute z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2", positions[index], selected === item ? "border-scan bg-scan text-canvas" : "border-line-strong bg-surface text-ink-faint")}><span className="sr-only">{item}</span></button>)}
  </div>;
}
function HandTarget({ selected }: { selected: Finger }) { return <div className="card-surface flex items-center gap-2 p-3"><Fingerprint className="h-4 w-4 text-scan" /><p className="font-mono text-[10px] text-ink-muted">Current target: {selected} finger</p></div>; }

