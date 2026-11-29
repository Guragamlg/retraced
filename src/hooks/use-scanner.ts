"use client";

import * as React from "react";
import {
  applyCLAHE,
  centreCropSquare,
  imageStats,
  loadImageFile,
  loadImageFromUrl,
  resizeGray,
  ridgeContrast,
  toNHWC,
  type GrayImage,
  type LoadedImage,
} from "@/lib/imaging";
import {
  fetchModelBuffer,
  inputLayoutFor,
  loadModel,
  parseLabelMap,
  probeAssets,
  runInference,
  subjectForIndex,
  type AssetReport,
  type LabelMap,
  type LoadedModel,
  type Prediction,
} from "@/lib/inference";
import { MODELS, MODEL_FILES, type FallbackMetrics, type ModelId } from "@/lib/models";
import { bridgePayloadToFile, dataUrlToFile, frameToDataUrl } from "@/lib/scanner-device";
import { sha256Hex } from "@/lib/utils";

export type ScanMode = "mobilenet_v2" | "resnet50" | "consensus";

export type ModelRun = {
  model: ModelId;
  predictions: Prediction[];
  inferenceMs: number;
  preprocessingMs: number;
  inputSize: number;
  classCount: number;
  outputName: string;
  softmaxApplied: boolean;
  loadedInMs: number;
  fromCache: boolean;
  bytes: number;
};

export type ScanRecord = {
  id: string;
  mode: ScanMode;
  threshold: number;
  claheEnabled: boolean;
  createdAt: string;
  hash: string;
  runs: ModelRun[];
  consensus: {
    agreement: boolean;
    subject: string;
    confidence: number;
    verdict: "verified" | "rejected";
    spread: number;
  };
  topK: Array<{ subject: string; confidence: number }>;
  predictedSubject: string;
  confidence: number;
  status: "verified" | "rejected";
  inferenceMs: number;
  preprocessingMs: number;
  sourceLabel: string;
  inputSize: number;
};

export type LoadStatus = "idle" | "downloading" | "initialising" | "cached" | "error";

/** Where the current capture came from. Readers verify on their own. */
export type CaptureOrigin = "reader" | "file" | "sample";

type ProgressState = Record<ModelId, { ratio: number; status: LoadStatus; message?: string }>;

const SAMPLE_PRINTS = [
  { id: "sample-01", label: "Loop pattern, crisp capture", url: "/samples/sample-01.jpg", note: "young ridge structure" },
  { id: "sample-02", label: "Whorl, heavy wear", url: "/samples/sample-02.jpg", note: "dry and faded ridges" },
  { id: "sample-03", label: "Loop, archival ink", url: "/samples/sample-03.jpg", note: "dark, high contrast" },
  { id: "sample-04", label: "Loop, faint latents", url: "/samples/sample-04.jpg", note: "recovered by CLAHE" },
  { id: "sample-05", label: "Loop, partial roll", url: "/samples/sample-05.jpg", note: "off centre capture" },
  { id: "sample-06", label: "Loop, clean reference", url: "/samples/sample-06.jpg", note: "baseline print" },
];

export { SAMPLE_PRINTS };

export function useScanner() {
  const [source, setSource] = React.useState<LoadedImage | null>(null);
  const [sourceLabel, setSourceLabel] = React.useState("No capture loaded");
  const [busy, setBusy] = React.useState(false);
  const [claheEnabled, setClaheEnabled] = React.useState(true);
  const [threshold, setThreshold] = React.useState(0.75);
  const [mode, setMode] = React.useState<ScanMode>("consensus");
  const [error, setError] = React.useState<string | null>(null);
  const [record, setRecord] = React.useState<ScanRecord | null>(null);
  const [labels, setLabels] = React.useState<LabelMap | null>(null);
  const [metrics, setMetrics] = React.useState<FallbackMetrics | null>(null);
  const [assets, setAssets] = React.useState<AssetReport | null>(null);
  const [progress, setProgress] = React.useState<ProgressState>({
    mobilenet_v2: { ratio: 0, status: "idle" },
    resnet50: { ratio: 0, status: "idle" },
  });
  const [elapsed, setElapsed] = React.useState(0);
  const [reveal, setReveal] = React.useState<"empty" | "scanning" | "settled">("empty");
  const [origin, setOrigin] = React.useState<CaptureOrigin>("file");
  const queued = React.useRef<ScanMode | null>(null);

  const assetsChecked = React.useRef(false);

  React.useEffect(() => {
    if (assetsChecked.current) return;
    assetsChecked.current = true;
    let active = true;
    probeAssets()
      .then((report) => {
        if (active) setAssets(report);
      })
      .catch(() => {
        if (active) setAssets(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Label map and metrics report are small, so they load as soon as the studio
  // mounts. A missing file simply falls back to generated subject ids.
  React.useEffect(() => {
    if (!assets) return;
    let active = true;
    if (assets.labelMapUrl && assets.labelMapAvailable) {
      fetchModelBuffer(assets.labelMapUrl)
        .then((buffer) => {
          const text = new TextDecoder().decode(buffer);
          if (active) setLabels(parseLabelMap(JSON.parse(text)));
        })
        .catch(() => undefined);
    }
    if (assets.metricsUrl && assets.metricsAvailable) {
      fetchModelBuffer(assets.metricsUrl)
        .then(async (buffer) => {
          const text = new TextDecoder().decode(buffer);
          const { normaliseMetrics } = await import("@/lib/models");
          if (active) setMetrics(normaliseMetrics(JSON.parse(text)));
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [assets]);

  const cropped = React.useMemo(() => {
    if (!source) return null;
    return centreCropSquare(source.gray);
  }, [source]);

  const enhanced = React.useMemo(() => {
    if (!cropped) return null;
    return applyCLAHE(cropped, 2.0, 8).image;
  }, [cropped]);

  const activeGray = claheEnabled ? enhanced : cropped;

  const stats = React.useMemo(() => {
    if (!cropped) return null;
    return {
      raw: imageStats(cropped),
      enhanced: enhanced ? imageStats(enhanced) : null,
      contrastRaw: ridgeContrast(resizeGray(cropped, 128, 128)),
      contrastEnhanced: enhanced ? ridgeContrast(resizeGray(enhanced, 128, 128)) : 0,
      capture: { width: source?.width ?? 0, height: source?.height ?? 0 },
    };
  }, [cropped, enhanced, source]);

  const labelFor = React.useCallback(
    (index: number) => subjectForIndex(labels, index),
    [labels],
  );

  /**
   * Commits a decoded capture: swaps the print, restarts the hand reveal, and
   * remembers where it came from so a reader frame is never mistaken for a file.
   */
  const commit = React.useCallback(
    (loaded: LoadedImage, label: string, from: "reader" | "file" | "sample") => {
      setSource((current) => {
        if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
        return loaded;
      });
      setSourceLabel(label);
      setRecord(null);
      setOrigin(from);
      setReveal("scanning");
    },
    [],
  );

  const loadSource = React.useCallback(
    async (file: File) => {
      setError(null);
      try {
        const loaded = await loadImageFile(file, file.name);
        commit(loaded, file.name, "file");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That image could not be read.");
      }
    },
    [commit],
  );

  const loadSample = React.useCallback(
    async (sample: (typeof SAMPLE_PRINTS)[number]) => {
      setError(null);
      try {
        const loaded = await loadImageFromUrl(sample.url, sample.label);
        commit(loaded, sample.label, "sample");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The sample could not be loaded.");
      }
    },
    [commit],
  );

  /** A raw grey frame straight off a reader. Never touches the network. */
  const ingestReaderFrame = React.useCallback(
    async (frame: { pixels: Uint8Array; width: number; height: number }, readerName: string) => {
      setError(null);
      try {
        const url = frameToDataUrl(frame.pixels, frame.width, frame.height);
        if (!url) throw new Error("The reader sent a frame this tab could not paint.");
        const loaded = await loadImageFile(await (await fetch(url)).blob(), "reader-frame.png");
        commit(loaded, `${readerName} capture`, "reader");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That reader frame could not be read.");
      }
    },
    [commit],
  );

  /** A base64 frame from a vendor daemon or a keyboard-wedge file drop. */
  const ingestBridgePayload = React.useCallback(
    async (payload: string, label: string) => {
      setError(null);
      try {
        const file = bridgePayloadToFile(payload, "reader-bridge.png");
        const loaded = await loadImageFile(file, file.name);
        commit(loaded, label, "reader");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The reader payload could not be read.");
      }
    },
    [commit],
  );

  /** The hand finished drawing, so the reveal hands the frame to the engines. */
  const settle = React.useCallback(() => {
    setReveal((current) => (current === "settled" ? current : "settled"));
  }, []);

  // A scan from the reader verifies by itself, which is the whole point of a
  // plug-in scanner: present a finger, get a verdict. It only queues when the
  // engines are actually present, so a missing upload never throws at the beat.
  React.useEffect(() => {
    if (reveal !== "scanning" || origin !== "reader") return;
    if (!assets?.models.mobilenet_v2.available) return;
    queued.current = mode;
  }, [reveal, origin, assets, mode]);

  const clearSource = React.useCallback(() => {
    setSource((current) => {
      if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
      return null;
    });
    setSourceLabel("No capture loaded");
    setRecord(null);
    setReveal("empty");
  }, []);

  const ensureModel = React.useCallback(
    async (id: ModelId): Promise<LoadedModel> => {
      const asset = assets?.models[id];
      if (!asset?.url || !asset.available) {
        throw new Error(
          `Awaiting model weights in the Supabase ${assets?.bucket ?? "models"} bucket. Upload ${MODELS[id].file} to run this engine.`,
        );
      }
      setProgress((current) => ({
        ...current,
        [id]: { ratio: 0, status: "downloading" },
      }));
      try {
        const model = await loadModel(id, asset.url, MODELS[id].inputSize, (state) => {
          setProgress((current) => ({
            ...current,
            [id]: { ratio: state.ratio, status: state.fromCache ? "cached" : "downloading" },
          }));
        });
        setProgress((current) => ({
          ...current,
          [id]: { ratio: 1, status: model.fromCache ? "cached" : "initialising" },
        }));
        return model;
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "The engine failed to load.";
        setProgress((current) => ({
          ...current,
          [id]: { ratio: 0, status: "error", message },
        }));
        throw caught;
      }
    },
    [assets],
  );

  const run = React.useCallback(
    async (requested: ScanMode = mode) => {
      if (!activeGray) {
        setError("Load a fingerprint image or pick a sample first.");
        return null;
      }
      setBusy(true);
      setError(null);
      setElapsed(0);
      const startedClock = performance.now();
      const timer = window.setInterval(() => {
        setElapsed(Math.round(performance.now() - startedClock));
      }, 100);

      try {
        const targets: ModelId[] =
          requested === "consensus" ? ["mobilenet_v2", "resnet50"] : [requested];

        const runs: ModelRun[] = [];

        for (const id of targets) {
          const model = await ensureModel(id);
          const preprocessStart = performance.now();
          const size = model.inputSize || MODELS[id].inputSize;
          const { tensor } = toNHWC(activeGray, size);
          const preprocessingMs = performance.now() - preprocessStart;

          const result = await runInference(
            model,
            tensor,
            size,
            labelFor,
            inputLayoutFor(model),
          );

          runs.push({
            model: id,
            predictions: result.predictions,
            inferenceMs: result.inferenceMs,
            preprocessingMs,
            inputSize: size,
            classCount: result.classCount,
            outputName: result.outputName,
            softmaxApplied: result.softmaxApplied,
            loadedInMs: model.loadedInMs,
            fromCache: model.fromCache,
            bytes: model.bytes,
          });
        }

        const primary = runs[0];
        const secondary = runs[1];
        const agreement =
          runs.length < 2
            ? true
            : primary.predictions[0]?.subject === secondary.predictions[0]?.subject;

        const mergedTop = mergeTopK(runs);
        const subject = mergedTop[0]?.subject ?? "unresolved";
        const confidence = mergedTop[0]?.confidence ?? 0;
        const verdict: "verified" | "rejected" = confidence >= threshold ? "verified" : "rejected";
        const spread =
          runs.length < 2
            ? 0
            : Math.abs((primary.predictions[0]?.confidence ?? 0) - (secondary.predictions[0]?.confidence ?? 0));

        const hash = await sha256Hex(
          `${subject}|${confidence.toFixed(6)}|${requested}|${threshold}|${claheEnabled}|${Date.now()}`,
        );

        const next: ScanRecord = {
          id: crypto.randomUUID ? crypto.randomUUID() : hash.slice(0, 32),
          mode: requested,
          threshold,
          claheEnabled,
          createdAt: new Date().toISOString(),
          hash,
          runs,
          consensus: {
            agreement,
            subject,
            confidence,
            verdict,
            spread,
          },
          topK: mergedTop,
          predictedSubject: subject,
          confidence,
          status: verdict,
          inferenceMs: runs.reduce((total, run) => total + run.inferenceMs, 0),
          preprocessingMs: runs.reduce((total, run) => total + run.preprocessingMs, 0),
          sourceLabel,
          inputSize: primary.inputSize,
        };

        setRecord(next);
        return next;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Inference stopped unexpectedly.");
        return null;
      } finally {
        window.clearInterval(timer);
        setBusy(false);
      }
    },
    [activeGray, claheEnabled, ensureModel, labelFor, mode, sourceLabel, threshold],
  );

  /**
   * Verify, but never before the print has finished drawing. A reader frame
   * queues itself here, so the reveal plays to completion and the result lands
   * on the beat rather than interrupting it.
   */
  const requestRun = React.useCallback(
    (requested: ScanMode = mode): Promise<ScanRecord | null> | null => {
      if (!activeGray) {
        setError("Load a print first, from the reader or a file.");
        return null;
      }
      if (reveal !== "settled") {
        queued.current = requested;
        return null;
      }
      return run(requested);
    },
    [activeGray, mode, reveal, run],
  );

  React.useEffect(() => {
    if (reveal !== "settled" || !queued.current) return;
    const requested = queued.current;
    queued.current = null;
    void run(requested);
  }, [reveal, run]);

  const reset = React.useCallback(() => {
    setRecord(null);
    setError(null);
    setElapsed(0);
  }, []);

  return {
    source,
    sourceLabel,
    cropped,
    enhanced,
    activeGray,
    stats,
    claheEnabled,
    setClaheEnabled,
    threshold,
    setThreshold,
    mode,
    setMode,
    busy,
    error,
    setError,
    record,
    assets,
    labels,
    metrics,
    progress,
    elapsed,
    run,
    requestRun,
    loadSource,
    loadSample,
    ingestReaderFrame,
    ingestBridgePayload,
    clearSource,
    reset,
    reveal,
    settle,
    origin,
    samplePrints: SAMPLE_PRINTS,
    modelSpecs: MODELS,
    modelFiles: MODEL_FILES,
  };
}

function mergeTopK(runs: ModelRun[]) {
  const accumulator = new Map<string, { sum: number; count: number }>();
  for (const run of runs) {
    for (const prediction of run.predictions) {
      const entry = accumulator.get(prediction.subject) ?? { sum: 0, count: 0 };
      entry.sum += prediction.confidence;
      entry.count += 1;
      accumulator.set(prediction.subject, entry);
    }
  }
  return Array.from(accumulator.entries())
    .map(([subject, value]) => ({ subject, confidence: value.sum / value.count }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5);
}

export function grayToDataUrl(gray: GrayImage, width = 320) {
  const scale = width / gray.width;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(gray.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const output = ctx.createImageData(gray.width, gray.height);
  for (let i = 0, p = 0; i < gray.data.length; i += 1, p += 4) {
    const value = gray.data[i];
    output.data[p] = value;
    output.data[p + 1] = value;
    output.data[p + 2] = value;
    output.data[p + 3] = 255;
  }
  const staging = document.createElement("canvas");
  staging.width = gray.width;
  staging.height = gray.height;
  staging.getContext("2d")?.putImageData(output, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(staging, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}
