"use client";

import * as React from "react";
import { Cpu, LockKeyhole, ScanEye, Waves } from "lucide-react";
import { useCopy } from "@/components/theme/language-provider";

const PIPELINE = [
  { icon: ScanEye, label: "USB Capture", metric: "01 / input", standard: "One reader frame, normalized in this browser.", simple: "A reader sends one print to this tab." },
  { icon: Waves, label: "CLAHE Recovery", metric: "02 / contrast", standard: "8 × 8 local tiles, clip limit 2.0.", simple: "Small areas get clearer contrast." },
  { icon: Cpu, label: "ONNX WASM", metric: "03 / CPU", standard: "Exact NHWC input, [1, H, W, 3], float32 divided by 255.", simple: "The model runs on this device." },
  { icon: LockKeyhole, label: "AES-256-GCM Vault", metric: "04 / seal", standard: "Fresh 12-byte IV, encrypted template payload.", simple: "A new key lock protects each saved print." },
] as const;

export function InteractivePipelineStrip() {
  const [active, setActive] = React.useState(0);
  const { simple } = useCopy();
  const current = PIPELINE[active];
  return <section id="pipeline-tour" className="mx-auto max-w-7xl px-5 py-8 sm:px-8" aria-label="Interactive edge processing pipeline">
    <div className="mb-3 flex items-end justify-between gap-3"><div><p className="mono-label">Four local stages</p><p className="mt-1 text-[11px] text-ink-muted">Select a stage to inspect its boundary.</p></div><span className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-faint">0 network pixel upload</span></div>
    <div className="grid gap-1 rounded-xl border border-line bg-surface/35 p-1 sm:grid-cols-4">
      {PIPELINE.map((step, index) => { const Icon = step.icon; const selected = index === active; return <button key={step.label} type="button" aria-pressed={selected} onClick={() => setActive(index)} className={`flex min-h-14 items-center gap-2.5 rounded-lg px-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan ${selected ? "bg-surface-raised text-ink shadow-sm" : "text-ink-muted hover:bg-surface/70"}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border ${selected ? "border-scan/35 bg-scan/10 text-scan" : "border-line text-ink-faint"}`}><Icon className="h-4 w-4" /></span><span className="min-w-0"><span className="block truncate text-[11px] font-medium">{step.label}</span><span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint">{step.metric}</span></span></button>; })}
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas-deep/30 px-3 py-2"><p className="text-[11px] text-ink-muted" aria-live="polite">{simple ? current.simple : current.standard}</p><span className="font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">{String(active + 1).padStart(2, "0")} / 04</span></div>
  </section>;
}
