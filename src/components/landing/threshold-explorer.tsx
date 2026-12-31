"use client";

import * as React from "react";
import { useCopy } from "@/components/theme/language-provider";

function rates(threshold: number) {
  const position = threshold / 100;
  const far = 0.0004 + 0.1496 * Math.pow(1 - position, 3);
  const frr = 0.0004 + 0.1496 * Math.pow(position, 3);
  return { far, frr, inclusion: 100 * (1 - frr) };
}

function y(value: number) {
  const max = 0.16;
  return 94 - (value / max) * 78;
}

export function ThresholdExplorer() {
  const [threshold, setThreshold] = React.useState(50);
  const { simple } = useCopy();
  const current = rates(threshold);
  const eer = rates(50).far;
  const points = Array.from({ length: 21 }, (_, index) => {
    const x = 10 + index * 14;
    const value = rates(index * 5);
    return { x, far: y(value.far), frr: y(value.frr) };
  });
  const farPath = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.far}`).join(" ");
  const frrPath = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.frr}`).join(" ");
  const markerX = 10 + (threshold / 5) * 14;

  return (
    <section id="threshold-explorer" className="mx-auto max-w-7xl px-5 py-12 sm:px-8" aria-labelledby="threshold-title">
      <div className="grid gap-5 rounded-2xl border border-line bg-surface/50 p-4 sm:p-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8">
        <div>
          <p className="mono-label">ISO/IEC 19795 threshold explorer</p>
          <h2 id="threshold-title" className="mt-2 max-w-lg font-display text-[clamp(1.5rem,3vw,2.4rem)] font-medium leading-tight text-ink">
            {simple ? "See how a stricter cutoff changes errors." : "Move the decision threshold. Watch the error trade-off."}
          </h2>
          <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-ink-muted">
            {simple
              ? "This is a teaching simulation, not a measured scanner test. A higher cutoff can reject more worn prints."
              : "A conceptual operating-point illustration using FAR, FRR and an equal-error crossover. It is not a test result, conformance claim or ISO certification."}
          </p>
          <label htmlFor="threshold-slider" className="mt-5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
            <span>{simple ? "More accepting" : "Decision threshold"}</span>
            <output htmlFor="threshold-slider" className="text-scan">{threshold}%</output>
          </label>
          <input
            id="threshold-slider"
            type="range"
            min="0"
            max="100"
            step="1"
            value={threshold}
            onChange={(event) => setThreshold(Number(event.target.value))}
            aria-valuetext={`${threshold} percent decision threshold`}
            className="mt-2 h-8 w-full cursor-pointer accent-[var(--scan)]"
          />
          <div className="flex justify-between font-mono text-[9px] text-ink-faint">
            <span>more accepting</span><span>more strict</span>
          </div>
          <p className="mt-3 rounded-lg border border-line bg-canvas-deep/40 p-2.5 font-mono text-[9.5px] leading-relaxed text-ink-faint">
            EER crossover in this toy curve: 50%. Actual operating points require a defined population, protocol, sensor and independent evaluation.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_0.8fr]">
          <div className="rounded-xl border border-line bg-canvas-deep/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[13px] font-medium text-ink">Simulated error curves</h3>
              <span className="font-mono text-[8px] uppercase text-ink-faint">illustrative only</span>
            </div>
            <svg viewBox="0 0 300 110" className="mt-2 block h-auto w-full" role="img" aria-label="Illustrative FAR falls and FRR rises as the decision threshold increases. The curves cross at 50 percent.">
              {[0, 0.05, 0.1, 0.15].map((value) => (
                <g key={value}>
                  <line x1="10" x2="290" y1={y(value)} y2={y(value)} className="stroke-line" strokeDasharray="3 5" />
                  <text x="5" y={y(value) - 2} textAnchor="start" className="fill-ink-faint" fontSize="7">{Math.round(value * 100)}%</text>
                </g>
              ))}
              <path d={farPath} fill="none" className="stroke-scan" strokeWidth="2.5" strokeLinecap="round" />
              <path d={frrPath} fill="none" className="stroke-seal" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="150" x2="150" y1="12" y2="96" className="stroke-warn" strokeDasharray="2 4" />
              <circle cx="150" cy={y(eer)} r="4" className="fill-warn" />
              <line x1={markerX} x2={markerX} y1="12" y2="96" className="stroke-ink-faint" strokeDasharray="3 4" />
              <circle cx={markerX} cy={y(current.far)} r="3.5" className="fill-scan" />
              <circle cx={markerX} cy={y(current.frr)} r="3.5" className="fill-seal" />
              <text x="10" y="107" className="fill-ink-faint" fontSize="7">0</text>
              <text x="290" y="107" textAnchor="end" className="fill-ink-faint" fontSize="7">threshold 100</text>
            </svg>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] text-ink-muted">
              <span className="inline-flex items-center gap-1"><i className="h-1.5 w-3 rounded bg-scan" /> FAR</span>
              <span className="inline-flex items-center gap-1"><i className="h-1.5 w-3 rounded bg-seal" /> FRR</span>
              <span className="inline-flex items-center gap-1"><i className="h-1.5 w-3 rounded border border-ink-faint" /> EER crossover</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
            <Metric label="False accept rate" value={`${(current.far * 100).toFixed(2)}%`} tone="scan" detail="simulated FAR" />
            <Metric label="False reject rate" value={`${(current.frr * 100).toFixed(2)}%`} tone="seal" detail="simulated FRR" />
            <Metric label="Equal error rate" value={`${(eer * 100).toFixed(2)}%`} tone="neutral" detail="at the 50% crossover" />
            <Metric label="Worn-skin inclusion" value={`${current.inclusion.toFixed(1)}%`} tone="warm" detail="proxy from simulated FRR" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "scan" | "seal" | "neutral" | "warm" }) {
  const color = tone === "scan" ? "text-scan" : tone === "seal" ? "text-seal" : tone === "warm" ? "text-warn" : "text-ink";
  return (
    <div className="rounded-xl border border-line bg-canvas-deep/35 p-2.5">
      <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint">{label}</p>
      <p className={`mt-0.5 font-display text-[19px] tabular ${color}`}>{value}</p>
      <p className="font-mono text-[8px] text-ink-faint">{detail}</p>
    </div>
  );
}
