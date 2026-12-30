"use client";

import type * as OrtTypes from "onnxruntime-web";
import { MODELS_BUCKET, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/client";
import { MODEL_FILES, type ModelId } from "@/lib/models";

type OrtModule = typeof OrtTypes;

let ortPromise: Promise<OrtModule> | null = null;

/**
 * Where the runtime files live. Kept in one place so the copy script, the error
 * message and the loader cannot drift apart. The numeric segment retires the
 * unqualified URL that browsers cached as a failed import.
 */
export const ORT_WASM_PATH = "/ort/1/";

/**
 * Loads ONNX Runtime Web on demand. The WASM binaries are served from our own
 * origin at /ort so the same paths work in dev and on Vercel, and the
 * threading probe keeps single-threaded browsers working.
 */
export async function getOrt(): Promise<OrtModule> {
  if (ortPromise) return ortPromise;
  ortPromise = (async () => {
    const ort = await import("onnxruntime-web");

    // Served from our own origin, which is what the postinstall copy puts in
    // public/ort. The bundle resolves the jsep pair by name, so both the glue
    // module and the binary have to be there.
    //
    // The /1/ segment is not decoration. The unqualified path was published as
    // a 404 with a one day cache header before the files were copied, and a
    // browser that has seen a dynamic import fail will not try that URL again.
    // Versioning the directory retires the poisoned URL instead of asking the
    // reader to clear a cache.
    ort.env.wasm.wasmPaths = ORT_WASM_PATH;

    ort.env.wasm.simd = true;

    // Threads need SharedArrayBuffer, which needs cross origin isolation. Off
    // it, asking for more than one thread makes the runtime request a worker
    // it cannot spawn, which is a second way to end up with no backend.
    ort.env.wasm.numThreads =
      typeof crossOriginIsolated !== "undefined" && crossOriginIsolated ? 4 : 1;
    ort.env.wasm.proxy = false;

    ort.env.logLevel = "error";
    return ort;
  })();
  return ortPromise;
}

export type ModelAsset = {
  id: ModelId;
  file: string;
  url: string | null;
  bytes: number;
  available: boolean;
  source: "storage" | "local" | "missing";
};

export type AssetReport = {
  bucket: string;
  configured: boolean;
  models: Record<ModelId, ModelAsset>;
  labelMapUrl: string | null;
  labelMapAvailable: boolean;
  metricsUrl: string | null;
  metricsAvailable: boolean;
  checkedAt: number;
};

function publicUrl(file: string) {
  if (!SUPABASE_URL) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${MODELS_BUCKET}/${encodeURIComponent(file)}`;
}

async function probe(url: string | null) {
  if (!url) return { ok: false, bytes: 0 };
  try {
    const head = await fetch(url, { method: "HEAD", cache: "no-store" });
    if (head.ok) {
      const length = Number(head.headers.get("content-length") ?? "0");
      return { ok: true, bytes: Number.isFinite(length) ? length : 0 };
    }
  } catch {
    // Fall through to the ranged GET below: some storage CORS setups reject
    // HEAD but answer GET fine.
  }
  try {
    const ranged = await fetch(url, { headers: { Range: "bytes=0-0" }, cache: "no-store" });
    return { ok: ranged.ok || ranged.status === 206, bytes: 0 };
  } catch {
    return { ok: false, bytes: 0 };
  }
}

/** Checks Storage for the four model artefacts. Never throws. */
export async function probeAssets(): Promise<AssetReport> {
  const configured = isSupabaseConfigured();
  const lightUrl = publicUrl(MODEL_FILES.light);
  const heavyUrl = publicUrl(MODEL_FILES.heavy);
  const labelUrl = publicUrl(MODEL_FILES.labels);
  const metricsUrl = publicUrl(MODEL_FILES.metrics);

  const [light, heavy, labels, metrics] = await Promise.all([
    probe(lightUrl),
    probe(heavyUrl),
    probe(labelUrl),
    probe(metricsUrl),
  ]);

  return {
    bucket: MODELS_BUCKET,
    configured,
    models: {
      mobilenet_v2: {
        id: "mobilenet_v2",
        file: MODEL_FILES.light,
        url: lightUrl,
        bytes: light.bytes,
        available: light.ok,
        source: light.ok ? "storage" : "missing",
      },
      resnet50: {
        id: "resnet50",
        file: MODEL_FILES.heavy,
        url: heavyUrl,
        bytes: heavy.bytes,
        available: heavy.ok,
        source: heavy.ok ? "storage" : "missing",
      },
    },
    labelMapUrl: labelUrl,
    labelMapAvailable: labels.ok,
    metricsUrl,
    metricsAvailable: metrics.ok,
    checkedAt: Date.now(),
  };
}

// ------------------------------------------------------------------ caching

const CACHE_NAME = "retraced-models-v1";

async function readCached(url: string): Promise<ArrayBuffer | null> {
  if (typeof caches === "undefined") return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (!hit) return null;
    return await hit.arrayBuffer();
  } catch {
    return null;
  }
}

async function writeCached(url: string, response: Response) {
  if (typeof caches === "undefined") return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(url, response.clone());
  } catch {
    // Quota or private mode. The download still succeeded.
  }
}

export type DownloadProgress = {
  loaded: number;
  total: number;
  ratio: number;
  fromCache: boolean;
};

/**
 * Downloads a model with real byte progress. Served from the Cache API when a
 * previous visit already paid for it, which makes the second scan instant.
 */
export async function fetchModelBuffer(
  url: string,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<ArrayBuffer> {
  const cached = await readCached(url);
  if (cached) {
    onProgress?.({ loaded: cached.byteLength, total: cached.byteLength, ratio: 1, fromCache: true });
    return cached;
  }

  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "Weights are not in the bucket yet."
        : `Download failed with status ${response.status}.`,
    );
  }

  const total = Number(response.headers.get("content-length") ?? "0");
  if (!response.body || !total) {
    const buffer = await response.arrayBuffer();
    onProgress?.({ loaded: buffer.byteLength, total: buffer.byteLength, ratio: 1, fromCache: false });
    void writeCached(url, new Response(buffer.slice(0)));
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.({
        loaded,
        total,
        ratio: Math.min(1, loaded / total),
        fromCache: false,
      });
    }
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }

  void writeCached(url, new Response(buffer.slice(0), { headers: { "content-type": "application/octet-stream" } }));
  return buffer.buffer;
}

// ------------------------------------------------------------------- labels

export type LabelMap = {
  byIndex: Record<string, string>;
  entries: Array<{ index: number; subject: string }>;
};

/**
 * Parses label_map.json in any of the shapes it is likely to arrive in:
 * {"0": "S-0001"}, ["S-0001", ...], or {"index_to_subject": {...}}.
 */
export function parseLabelMap(raw: unknown): LabelMap {
  const byIndex: Record<string, string> = {};
  const push = (index: number | string, subject: unknown) => {
    if (typeof subject !== "string" && typeof subject !== "number") return;
    byIndex[String(index)] = String(subject);
  };

  const walk = (node: unknown, depth = 0) => {
    if (depth > 3 || node === null) return;
    if (Array.isArray(node)) {
      node.forEach((value, index) => push(index, value));
      return;
    }
    if (typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    const nestedKey = ["index_to_subject", "idx_to_subject", "classes", "labels", "mapping"].find(
      (key) => key in record,
    );
    if (nestedKey) {
      walk(record[nestedKey], depth + 1);
      return;
    }
    const numericKeys = Object.keys(record).filter((key) => /^\d+$/.test(key));
    if (numericKeys.length) {
      numericKeys.forEach((key) => push(key, record[key]));
      return;
    }
    Object.entries(record).forEach(([key, value]) => {
      if (typeof value === "string" || typeof value === "number") push(key, value);
    });
  };

  walk(raw);

  const entries = Object.entries(byIndex)
    .map(([index, subject]) => ({ index: Number(index), subject }))
    .filter((entry) => Number.isFinite(entry.index))
    .sort((a, b) => a.index - b.index);

  return { byIndex, entries };
}

export function subjectForIndex(labels: LabelMap | null, index: number) {
  const mapped = labels?.byIndex[String(index)];
  if (mapped) return mapped;
  return `Subject #${String(index).padStart(4, "0")}`;
}

// ---------------------------------------------------------------- inference

export type LoadedModel = {
  id: ModelId;
  session: OrtTypes.InferenceSession;
  inputName: string;
  inputSize: number;
  outputName: string;
  hasProbabilities: boolean;
  loadedInMs: number;
  bytes: number;
  fromCache: boolean;
  executionProvider: string;
};

const sessions = new Map<ModelId, LoadedModel>();

export function cachedSession(id: ModelId) {
  return sessions.get(id) ?? null;
}

function resolveInputSize(dims: readonly (number | string | undefined)[], fallback: number) {
  // Accept NHWC [1, H, W, 3] and NCHW [1, 3, H, W]. Mirrored square inputs are
  // treated as square, and any dynamic axis keeps the model's own default.
  const numbers = dims.map((dim) => (typeof dim === "number" ? dim : 0));
  if (numbers.length === 4) {
    const [, a, b, c] = numbers;
    const isNCHW = a === 3;
    const height = isNCHW ? b : a;
    const width = isNCHW ? c : b;
    if (height > 0 && width > 0) return { height, width, layout: isNCHW ? "nchw" : "nhwc" } as const;
    const known = [a, b, c].filter((value) => value > 0);
    if (known.length) return { height: known[0], width: known[known.length - 1] || known[0], layout: isNCHW ? "nchw" : "nhwc" } as const;
  }
  return { height: fallback, width: fallback, layout: "nhwc" } as const;
}

export async function loadModel(
  id: ModelId,
  url: string,
  fallbackInputSize: number,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<LoadedModel> {
  const existing = sessions.get(id);
  if (existing) return existing;

  const ort = await getOrt();
  const started = performance.now();
  let fromCache = false;
  const buffer = await fetchModelBuffer(url, (progress) => {
    fromCache = progress.fromCache;
    onProgress?.(progress);
  });

  let session: OrtTypes.InferenceSession;
  try {
    session = await ort.InferenceSession.create(buffer, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
      executionMode: "sequential",
    });
  } catch (error) {
    sessions.delete(id);
    const detail = error instanceof Error ? error.message : "Unknown runtime error.";
    throw new Error(
      `The ${id === "mobilenet_v2" ? "Edge Fast" : "Forensic Deep"} graph could not be created. ${detail}${
        /no available backend|dynamically imported module|Failed to fetch/i.test(detail)
          ? ` The runtime under ${ORT_WASM_PATH} did not load.`
          : ""
      }`,
    );
  }

  const inputMeta = firstInputMetadata(session);
  const inputName = session.inputNames[0] ?? "input";
  const outputNames = session.outputNames ?? ["probabilities"];
  const hasProbabilities = outputNames.includes("probabilities");
  const outputName = hasProbabilities ? "probabilities" : outputNames[0];
  const resolved = resolveInputSize(inputMeta, fallbackInputSize);

  const loaded: LoadedModel = {
    id,
    session,
    inputName,
    inputSize: resolved.height,
    outputName,
    hasProbabilities,
    loadedInMs: Math.round(performance.now() - started),
    bytes: buffer.byteLength,
    fromCache,
    executionProvider: "wasm",
  };
  sessions.set(id, loaded);
  return loaded;
}

export function unloadModels() {
  sessions.clear();
}

function softmax(logits: ArrayLike<number>) {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i += 1) if (logits[i] > max) max = logits[i];
  const exps = new Array<number>(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i += 1) {
    exps[i] = Math.exp(logits[i] - max);
    sum += exps[i];
  }
  for (let i = 0; i < logits.length; i += 1) exps[i] /= sum;
  return exps;
}

export type Prediction = {
  subject: string;
  confidence: number;
};

export type InferenceResult = {
  model: ModelId;
  predictions: Prediction[];
  inferenceMs: number;
  inputSize: number;
  classCount: number;
  outputName: string;
  softmaxApplied: boolean;
  /**
   * The full score vector, in class order.
   *
   * The private vault needs the whole distribution rather than the top five:
   * a judge is not one of the 300 dataset classes, so the useful signal is the
   * shape of the vector, not which class wins.
   */
  scores: number[];
};

/**
 * One forward pass. Input is NHWC [1, H, W, 3] unless the graph declares an
 * NCHW layout, in which case the same values are transposed.
 */
export async function runInference(
  model: LoadedModel,
  tensorData: Float32Array,
  size: number,
  labelFor: (index: number) => string,
  layout: "nhwc" | "nchw" = "nhwc",
): Promise<InferenceResult> {
  const ort = await getOrt();
  const payload =
    layout === "nhwc" ? tensorData : transposeToNCHW(tensorData, size);

  const dims =
    layout === "nhwc" ? [1, size, size, 3] : [1, 3, size, size];
  const input = new ort.Tensor("float32", payload, dims);

  const feeds: Record<string, OrtTypes.Tensor> = { [model.inputName]: input };
  const started = performance.now();
  const output = await model.session.run(feeds);
  const inferenceMs = performance.now() - started;

  const key = model.outputName && output[model.outputName] ? model.outputName : Object.keys(output)[0];
  const raw = output[key]?.data as Float32Array | undefined;
  if (!raw) throw new Error("The model returned no tensor.");

  const looksNormalised =
    model.hasProbabilities ||
    (() => {
      let sum = 0;
      for (let i = 0; i < raw.length; i += 1) sum += raw[i];
      return Math.abs(sum - 1) < 0.05;
    })();

  const scores = looksNormalised ? Array.from(raw) : softmax(raw);

  const predictions = scores
    .map((confidence, index) => ({ index, confidence }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5)
    .map((entry) => ({ subject: labelFor(entry.index), confidence: entry.confidence }));

  return {
    model: model.id,
    predictions,
    inferenceMs,
    inputSize: size,
    classCount: scores.length,
    outputName: key,
    softmaxApplied: !looksNormalised,
    scores,
  };
}

function transposeToNCHW(nhwc: Float32Array, size: number) {
  const out = new Float32Array(nhwc.length);
  const plane = size * size;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const src = (y * size + x) * 3;
      const dst = y * size + x;
      out[dst] = nhwc[src];
      out[plane + dst] = nhwc[src + 1];
      out[2 * plane + dst] = nhwc[src + 2];
    }
  }
  return out;
}

/**
 * Reads the first input's declared dimensions.
 *
 * ONNX Runtime Web has shipped this under both `shape` and `dimensions`
 * depending on the version, so both are read before giving up.
 */
function firstInputMetadata(session: OrtTypes.InferenceSession): (number | string)[] {
  const meta = session.inputMetadata?.[0] ?? Object.values(session.inputMetadata ?? {})[0];
  if (!meta) return [];
  const record = meta as { dynamicshape?: unknown; shape?: unknown; dimensions?: unknown };
  for (const candidate of [record.shape, record.dimensions, record.dynamicshape]) {
    if (Array.isArray(candidate)) return candidate as (number | string)[];
  }
  return [];
}

export function inputLayoutFor(model: LoadedModel) {
  const dims = firstInputMetadata(model.session);
  if (dims.length === 4 && dims[1] === 3) return "nchw" as const;
  return "nhwc" as const;
}
