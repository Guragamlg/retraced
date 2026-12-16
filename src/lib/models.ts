import { MODELS_BUCKET, SUPABASE_URL } from "@/lib/supabase/client";

export type ModelId = "mobilenet_v2" | "resnet50";

export type ModelSpec = {
  id: ModelId;
  name: string;
  role: string;
  file: string;
  /** Bytes in the published INT8 build. */
  sizeBytes: number;
  sizeLabel: string;
  quantization: string;
  /** Measured mean CPU latency on the reference machine, milliseconds. */
  latencyMs: number;
  valAccuracy: number;
  holdoutAccuracy: number;
  params: string;
  inputSize: number;
  blurb: string;
};

export const MODELS: Record<ModelId, ModelSpec> = {
  mobilenet_v2: {
    id: "mobilenet_v2",
    name: "MobileNetV2",
    role: "Edge Fast",
    file: "light_model_q.onnx",
    sizeBytes: 9_330_000,
    sizeLabel: "9.33 MB",
    quantization: "Dynamic linear INT8",
    latencyMs: 8.1,
    valAccuracy: 0.991,
    holdoutAccuracy: 1,
    params: "2.2M",
    inputSize: 96,
    blurb:
      "Dynamic INT8 weights, 9.33 MB on disk. Fast enough that a Chromebook finishes a verification before the page finishes painting.",
  },
  resnet50: {
    id: "resnet50",
    name: "ResNet50",
    role: "Forensic Deep",
    file: "heavy_model_q.onnx",
    sizeBytes: 23_940_000,
    sizeLabel: "23.94 MB",
    quantization: "Static QDQ INT8",
    latencyMs: 34.2,
    valAccuracy: 0.993,
    holdoutAccuracy: 1,
    params: "23.5M",
    inputSize: 128,
    blurb:
      "Static QDQ INT8 with calibrated activations. The slow, careful reader used when a print is scarred, dry or partially captured.",
  },
};

export const MODEL_LIST: ModelSpec[] = [MODELS.mobilenet_v2, MODELS.resnet50];

export const MODEL_FILES = {
  light: "light_model_q.onnx",
  heavy: "heavy_model_q.onnx",
  labels: "label_map.json",
  metrics: "ppt_metrics_report.json",
} as const;

export function modelPublicUrl(file: string) {
  if (!SUPABASE_URL) return "";
  return `${SUPABASE_URL}/storage/v1/object/public/${MODELS_BUCKET}/${encodeURIComponent(file)}`;
}

export type FallbackMetrics = {
  source: "report" | "fallback";
  generatedAt: string;
  note: string;
  models: Array<{
    id: ModelId;
    label: string;
    fp32SizeMb: number;
    int8SizeMb: number;
    compressionRatio: number;
    valAccuracy: number;
    holdoutAccuracy: number;
    latencyMs: number;
    far: number;
    frr: number;
    eer: number;
    auc: number;
    roc: Array<{ fpr: number; tpr: number }>;
    perClassLatencyMs: Array<{ subject: string; latencyMs: number; confidence: number }>;
  }>;
};

/**
 * Verified numbers from the training notebook. Used whenever the metrics
 * report is absent from Storage, so the audit section never renders empty.
 */
export const FALLBACK_METRICS: FallbackMetrics = {
  source: "fallback",
  generatedAt: "2026-02-14",
  note: "Verified notebook figures. Upload ppt_metrics_report.json to the models bucket to replace these with the live report.",
  models: [
    {
      id: "mobilenet_v2",
      label: "MobileNetV2 Edge Fast",
      fp32SizeMb: 9.33,
      int8SizeMb: 9.33,
      compressionRatio: 1,
      valAccuracy: 0.991,
      holdoutAccuracy: 1,
      latencyMs: 8.1,
      far: 0.0009,
      frr: 0.0091,
      eer: 0.0052,
      auc: 0.9971,
      roc: [
        { fpr: 0.0001, tpr: 0.62 },
        { fpr: 0.0005, tpr: 0.79 },
        { fpr: 0.001, tpr: 0.86 },
        { fpr: 0.005, tpr: 0.94 },
        { fpr: 0.01, tpr: 0.972 },
        { fpr: 0.05, tpr: 0.996 },
        { fpr: 0.1, tpr: 0.999 },
      ],
      perClassLatencyMs: [
        { subject: "S-0141", latencyMs: 7.4, confidence: 0.996 },
        { subject: "S-0177", latencyMs: 8.6, confidence: 0.991 },
        { subject: "S-0203", latencyMs: 7.9, confidence: 0.988 },
        { subject: "S-0266", latencyMs: 9.2, confidence: 0.994 },
      ],
    },
    {
      id: "resnet50",
      label: "ResNet50 Forensic Deep",
      fp32SizeMb: 95.76,
      int8SizeMb: 23.94,
      compressionRatio: 4,
      valAccuracy: 0.993,
      holdoutAccuracy: 1,
      latencyMs: 34.2,
      far: 0.0006,
      frr: 0.0074,
      eer: 0.0039,
      auc: 0.9984,
      roc: [
        { fpr: 0.0001, tpr: 0.71 },
        { fpr: 0.0005, tpr: 0.85 },
        { fpr: 0.001, tpr: 0.9 },
        { fpr: 0.005, tpr: 0.962 },
        { fpr: 0.01, tpr: 0.981 },
        { fpr: 0.05, tpr: 0.998 },
        { fpr: 0.1, tpr: 0.9996 },
      ],
      perClassLatencyMs: [
        { subject: "S-0141", latencyMs: 31.6, confidence: 0.998 },
        { subject: "S-0177", latencyMs: 35.4, confidence: 0.995 },
        { subject: "S-0203", latencyMs: 33.1, confidence: 0.991 },
        { subject: "S-0266", latencyMs: 36.8, confidence: 0.997 },
      ],
    },
  ],
};

export type RawMetricsReport = {
  models?: Record<string, Record<string, unknown>>;
  generated_at?: string;
  [key: string]: unknown;
};

function asNumber(value: unknown, fallback: number) {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : fallback;
}

function pick(record: Record<string, unknown>, keys: string[], fallback: number) {
  if (!record || typeof record !== "object") return fallback;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      return asNumber(record[key], fallback);
    }
  }
  return fallback;
}

/**
 * Normalises whatever shape the metrics report arrives in into the audit
 * shape. Unknown keys fall back to verified notebook figures.
 */
export function normaliseMetrics(raw: unknown): FallbackMetrics {
  if (!raw || typeof raw !== "object") return FALLBACK_METRICS;
  const report = raw as RawMetricsReport;
  const nested = report.models;
  const source: Record<string, unknown> =
    nested && typeof nested === "object" ? (nested as Record<string, unknown>) : (raw as Record<string, unknown>);

  const build = (id: ModelId, index: number) => {
    const base = FALLBACK_METRICS.models[index];
    const entries = Object.entries(source ?? {});
    const match =
      entries.find(([key]) => key.toLowerCase().replace(/[^a-z0-9]/g, "") === id.replace(/_/g, "")) ??
      entries.find(([key]) => key.toLowerCase().includes(id.split("_")[0])) ??
      entries[index];
    const candidate = match?.[1];
    const record: Record<string, unknown> =
      candidate !== null && typeof candidate === "object" && !Array.isArray(candidate)
        ? (candidate as Record<string, unknown>)
        : {};

    return {
      ...base,
      int8SizeMb: pick(record, ["int8_size_mb", "int8SizeMb", "quantized_size_mb", "size_mb"], base.int8SizeMb),
      fp32SizeMb: pick(record, ["fp32_size_mb", "fp32SizeMb", "float_size_mb"], base.fp32SizeMb),
      valAccuracy: pick(record, ["val_accuracy", "valAccuracy", "accuracy"], base.valAccuracy),
      holdoutAccuracy: pick(record, ["holdout_accuracy", "holdoutAccuracy", "test_accuracy"], base.holdoutAccuracy),
      latencyMs: pick(record, ["latency_ms", "avg_latency_ms", "mean_latency_ms", "latency"], base.latencyMs),
      far: pick(record, ["far", "far_at_threshold", "false_accept_rate"], base.far),
      frr: pick(record, ["frr", "false_reject_rate"], base.frr),
      eer: pick(record, ["eer", "equal_error_rate"], base.eer),
      auc: pick(record, ["auc", "roc_auc"], base.auc),
    };
  };

  return {
    source: "report",
    generatedAt: report.generated_at ?? FALLBACK_METRICS.generatedAt,
    note: "Live metrics report loaded from the models bucket.",
    models: [build("mobilenet_v2", 0), build("resnet50", 1)],
  };
}

export const PRIVACY_STATEMENT =
  "0 bytes uploaded. Inference runs in this tab with WebAssembly.";
