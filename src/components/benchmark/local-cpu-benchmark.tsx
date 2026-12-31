"use client";

import * as React from "react";
import { Activity, Cpu, Play, ShieldCheck } from "lucide-react";
import { useCopy } from "@/components/theme/language-provider";
import { applyCLAHE, loadImageFromUrl, toNHWC } from "@/lib/imaging";
import { describeRidgePattern } from "@/lib/vault/descriptor";
import { MODELS, type ModelId, modelPublicUrl } from "@/lib/models";
import { cachedSession, loadModel, runInference } from "@/lib/inference";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/motion/rolling-number";

type Results = { clahe: number; ridge: number; aes: number; total: number; memoryKb: number; memorySource: string; onnx: string; onnxMs: number | null; completedAt: number };
const PASSES = 5;
function average(values: number[]) { return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length); }

export function LocalCpuBenchmark({ compact = false }: { compact?: boolean }) {
  const { simple } = useCopy();
  const [running, setRunning] = React.useState(false);
  const [phase, setPhase] = React.useState("");
  const [error, setError] = React.useState("");
  const [results, setResults] = React.useState<Results | null>(null);

  async function run() {
    if (running) return;
    setRunning(true);
    setError("");
    setResults(null);
    try {
      setPhase(simple ? "Loading local sample" : "Loading local sample print");
      const sample = await loadImageFromUrl("/samples/sample-06.jpg", "CPU benchmark sample");
      const start = performance.now();
      const claheRuns: number[] = [];
      let enhanced = sample.gray;
      setPhase(simple ? "Testing contrast" : "Timing five CLAHE passes");
      for (let index = 0; index < PASSES; index += 1) {
        const before = performance.now();
        enhanced = applyCLAHE(sample.gray, 2, 8).image;
        claheRuns.push(performance.now() - before);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      const clahe = average(claheRuns);

      setPhase(simple ? "Reading ridge tiles" : "Timing ridge orientation tile extraction");
      const ridgeRuns: number[] = [];
      let descriptor = describeRidgePattern(enhanced);
      for (let index = 0; index < PASSES; index += 1) {
        const before = performance.now();
        descriptor = describeRidgePattern(enhanced);
        ridgeRuns.push(performance.now() - before);
      }
      const ridge = average(ridgeRuns);

      setPhase(simple ? "Checking local encryption" : "Timing AES-256-GCM round trips");
      const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const payload = new TextEncoder().encode(JSON.stringify({ width: sample.gray.width, height: sample.gray.height, checksumInput: Array.from(sample.gray.data.slice(0, 32)) }));
      const aesRuns: number[] = [];
      for (let index = 0; index < PASSES; index += 1) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const before = performance.now();
        const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, payload);
        const opened = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, sealed);
        aesRuns.push(performance.now() - before);
        if (opened.byteLength !== payload.byteLength) throw new Error("AES-GCM round trip length mismatch.");
      }
      const aes = average(aesRuns);

      let onnx = "Not cached, skipped";
      let onnxMs: number | null = null;
      setPhase(simple ? "Checking saved model" : "Checking local ONNX model cache");
      const candidates: ModelId[] = ["mobilenet_v2", "resnet50"];
      for (const id of candidates) {
        const spec = MODELS[id];
        const url = modelPublicUrl(spec.file);
        if (!url) continue;
        let model = cachedSession(id);
        if (!model && typeof caches !== "undefined") {
          const cached = await caches.match(url).catch(() => undefined);
          if (cached) model = await loadModel(id, url, spec.inputSize);
        }
        if (!model) continue;
        const input = toNHWC(enhanced, model.inputSize);
        const before = performance.now();
        await runInference(model, input.tensor, model.inputSize, (index) => `class-${index}`, "nhwc");
        onnxMs = performance.now() - before;
        onnx = `${spec.name}, WASM`;
        break;
      }

      const estimated = sample.gray.data.byteLength + enhanced.data.byteLength + descriptor.tiles.reduce((bytes, tile) => bytes + tile.patch.byteLength + tile.histogram.length * 8 + 96, 0) + payload.byteLength * 2;
      const memory = performance as Performance & { memory?: { usedJSHeapSize?: number } };
      const memoryKb = memory.memory?.usedJSHeapSize ? Math.round(memory.memory.usedJSHeapSize / 1024) : Math.round(estimated / 1024);
      const memorySource = memory.memory?.usedJSHeapSize ? "browser JS heap, whole page" : "estimated typed-array working set";
      setResults({ clahe, ridge, aes, total: performance.now() - start, memoryKb, memorySource, onnx, onnxMs, completedAt: Date.now() });
      setPhase(simple ? "Done on this device" : "Local benchmark complete");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The local benchmark did not complete.");
      setPhase("");
    } finally {
      setRunning(false);
    }
  }

  React.useEffect(() => {
    const trigger = () => { void run(); };
    window.addEventListener("retraced:run-benchmark", trigger);
    try {
      if (window.sessionStorage.getItem("retraced-benchmark-pending") === "1") {
        window.sessionStorage.removeItem("retraced-benchmark-pending");
        trigger();
      }
    } catch { /* The visible button remains available. */ }
    return () => window.removeEventListener("retraced:run-benchmark", trigger);
  }, [running, simple]);

  return (
    <section id="local-cpu-benchmark" className={cn("card-surface top-light scroll-mt-24", compact ? "p-3" : "mt-4 p-4 sm:p-5")} aria-labelledby="local-benchmark-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="mono-label flex items-center gap-1.5"><Cpu className="h-3 w-3 text-scan" />{simple ? "This device" : "Local CPU benchmark"}</p><h2 id="local-benchmark-title" className="mt-1 font-display text-[17px] font-medium text-ink">{simple ? "Run the local pipeline" : "Test your device"}</h2><p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-ink-muted">{simple ? "Five local runs measure image cleanup, ridge tiles and real encryption. A saved model may add a WASM inference check." : "Five passes time client-side CLAHE, ridge orientation extraction and real AES-256-GCM round trips. A cached ONNX model adds a measured WASM inference run."}</p></div>
        <button id="run-local-cpu-benchmark" type="button" onClick={() => void run()} disabled={running} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-scan/45 bg-scan/10 px-4 font-mono text-[9px] uppercase tracking-[0.1em] text-scan transition-colors hover:bg-scan/15 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"><Play className="h-3.5 w-3.5" />{running ? simple ? "Running" : "Running local passes" : simple ? "Run test" : "Run Local CPU Benchmark"}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] text-ink-faint" aria-live="polite"><span className="inline-flex items-center gap-1.5 text-good"><ShieldCheck className="h-3 w-3" />Verified Local Execution</span><span>0 Cloud GPU calls</span>{phase ? <span className="text-scan">{phase}</span> : null}</div>
      {error ? <p className="mt-3 rounded-lg border border-warn/40 bg-warn/10 p-2 font-mono text-[10px] text-warn" role="alert">{error}</p> : null}
      {results ? <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="CLAHE, mean of 5" value="" number={results.clahe} decimals={2} suffix=" ms" />
        <Stat label="Ridge tiles, mean of 5" value="" number={results.ridge} decimals={2} suffix=" ms" />
        <Stat label="AES-256-GCM, mean of 5" value="" number={results.aes} decimals={2} suffix=" ms" />
        <Stat label="Total edge pipeline" value="" number={results.total} decimals={1} suffix=" ms" />
        <Stat label="Memory footprint" value={`${results.memoryKb.toLocaleString()} KB`} note={results.memorySource} />
        <div className="rounded-xl border border-line bg-canvas-deep/35 p-2.5 sm:col-span-2 lg:col-span-5"><p className="font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">Optional cached inference</p><p className="mt-1 font-mono text-[11px] tabular text-ink">{results.onnx}{results.onnxMs === null ? "" : ` · ${results.onnxMs.toFixed(2)} ms`}</p><p className="mt-1 text-[9px] text-ink-faint">{results.onnxMs === null ? "No local cached session was available, so no model download was started." : "Inference used a loaded or Cache API stored model. No scan image left this browser."}</p></div>
      </div> : <div className="mt-3 rounded-xl border border-line bg-canvas-deep/25 px-3 py-2.5"><p className="flex items-center gap-2 font-mono text-[9px] text-ink-faint"><Activity className="h-3 w-3" />{simple ? "Results appear here after the test." : "Measured timings appear here after a local run. No timing is prefilled."}</p></div>}
      {results ? <p className="mt-2 text-[9px] leading-relaxed text-ink-faint">{results.memorySource}. The memory figure is not a browser-wide biometric storage audit.</p> : null}
    </section>
  );
}

function Stat({ label, value, note, number, decimals = 0, suffix = "" }: { label: string; value: string; note?: string; number?: number; decimals?: number; suffix?: string }) {
  return <div className="rounded-xl border border-line bg-canvas-deep/35 p-2.5"><p className="font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint">{label}</p><p className="mt-1 font-mono text-[15px] tabular-nums text-ink">{number === undefined ? value : <RollingNumber value={number} decimals={decimals} suffix={suffix} />}</p>{note ? <p className="mt-1 text-[8px] leading-relaxed text-ink-faint">{note}</p> : null}</div>;
}
