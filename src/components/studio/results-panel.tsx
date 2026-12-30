"use client";

import * as React from "react";
import { Activity, ArrowLeftRight, Cpu, Gauge, ShieldCheck, Timer } from "lucide-react";
import { Badge, Meter } from "@/components/ui/misc";
import { Sparkline } from "@/components/charts/benchmark-charts";
import { MODELS } from "@/lib/models";
import { cn, formatMs } from "@/lib/utils";
import type { ScanRecord } from "@/hooks/use-scanner";

export function ResultsPanel({
  record,
  busy,
  elapsed,
  threshold,
  latencyHistory,
}: {
  record: ScanRecord | null;
  busy: boolean;
  elapsed: number;
  threshold: number;
  latencyHistory: number[];
}) {
  if (busy) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-line bg-canvas-deep/40 p-6">
        <div className="relative grid h-16 w-16 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full border border-scan/40" />
          <span className="absolute inset-2 rounded-full border border-scan/30" />
          <Activity className="h-5 w-5 animate-pulse text-scan" />
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-scan">
          reading ridges
        </p>
        <p className="font-mono text-[10px] tabular text-ink-faint">{elapsed} ms elapsed</p>
        <p className="max-w-xs text-center text-[11.5px] leading-relaxed text-ink-muted">
          First run downloads the weights once, then the browser cache serves them
          offline.
        </p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-canvas-deep/20 p-6 text-center">
        <ShieldCheck className="h-5 w-5 text-ink-faint" />
        <p className="text-[13px] text-ink">No verification yet</p>
        <p className="max-w-xs text-[12px] leading-relaxed text-ink-muted">
          Load a print, choose an engine, then run. The top five candidates, the latency
          and the privacy counter all appear here.
        </p>
      </div>
    );
  }

  const verified = record.confidence >= threshold;

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "rounded-xl border p-3.5",
          verified
            ? "border-good/40 bg-good/[0.06]"
            : "border-warn/40 bg-warn/[0.06]",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
              {verified ? "verified identity" : "below threshold"}
            </p>
            <p className="mt-0.5 font-display text-xl font-semibold text-ink">
              {record.predictedSubject}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
              confidence
            </p>
            <p className="font-mono text-xl tabular text-ink">
              {(record.confidence * 100).toFixed(2)}
              <span className="text-[11px] text-ink-faint">%</span>
            </p>
          </div>
        </div>
        <Meter
          value={record.confidence * 100}
          tone={verified ? "good" : "warn"}
          className="mt-2.5"
        />
        <div className="mt-1.5 flex items-center justify-between font-mono text-[9.5px] text-ink-faint">
          <span>threshold {(threshold * 100).toFixed(0)}%</span>
          <span>{record.consensus.agreement ? "consensus match" : "review required"}</span>
        </div>
      </div>

      <div>
        <p className="mono-label mb-1.5">top candidates</p>
        <ul className="space-y-1.5">
          {record.topK.map((entry, index) => (
            <li key={entry.subject} className="flex items-center gap-2">
              <span className="w-5 font-mono text-[9.5px] tabular text-ink-faint">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="w-24 truncate font-mono text-[11px] text-ink">
                {entry.subject}
              </span>
              <Meter
                value={entry.confidence * 100}
                tone={index === 0 ? (verified ? "good" : "warn") : "scan"}
                className="flex-1"
              />
              <span className="w-14 text-right font-mono text-[10.5px] tabular text-ink-muted">
                {(entry.confidence * 100).toFixed(2)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MetricTile
          icon={Timer}
          label="inference"
          value={formatMs(record.inferenceMs)}
          note={record.runs.map((run) => formatMs(run.inferenceMs)).join(" + ")}
        />
        <MetricTile
          icon={Gauge}
          label="preprocess"
          value={formatMs(record.preprocessingMs)}
          note={record.claheEnabled ? "CLAHE on" : "CLAHE off"}
        />
        <MetricTile
          icon={Cpu}
          label="provider"
          value="wasm"
          note="single thread"
        />
        <MetricTile
          icon={ShieldCheck}
          label="uploaded"
          value="0 bytes"
          note="local edge inference"
          tone="good"
        />
      </div>

      <div className="rounded-lg border border-line bg-canvas-deep/40 p-2.5">
        <div className="flex items-center justify-between">
          <p className="mono-label">latency history</p>
          <Sparkline values={latencyHistory.length ? latencyHistory : [record.inferenceMs]} />
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9.5px] text-ink-faint">
          {record.runs.map((run) => (
            <span key={run.model}>
              {MODELS[run.model].name}: {run.inputSize}px, {run.classCount} classes
              {run.softmaxApplied ? ", softmax applied" : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  note,
  tone = "neutral",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  note: string;
  tone?: "neutral" | "good";
}) {
  return (
    <div className="rounded-lg border border-line bg-canvas-deep/40 px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <Icon className={cn("h-3 w-3", tone === "good" ? "text-good" : "text-ink-faint")} />
        <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">{label}</p>
      </div>
      <p
        className={cn(
          "mt-0.5 font-mono text-[12.5px] tabular",
          tone === "good" ? "text-good" : "text-ink",
        )}
      >
        {value}
      </p>
      <p className="font-mono text-[9px] leading-tight text-ink-faint">{note}</p>
    </div>
  );
}

/** Side by side comparison used in consensus mode. */
export function ConsensusCompare({ record }: { record: ScanRecord | null }) {
  if (!record || record.runs.length < 2) return null;
  const [a, b] = record.runs;
  return (
    <div className="rounded-xl border border-line bg-canvas-deep/30 p-3">
      <div className="flex items-center justify-between">
        <p className="mono-label">dual engine comparison</p>
        <Badge tone={record.consensus.agreement ? "good" : "warn"}>
          <ArrowLeftRight className="h-3 w-3" />
          {record.consensus.agreement ? "consensus match" : "review required"}
        </Badge>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {[a, b].map((run) => (
          <div key={run.model} className="rounded-lg border border-line bg-surface/60 p-2.5">
            <p className="text-[11.5px] text-ink">{MODELS[run.model].name}</p>
            <p className="mt-0.5 font-mono text-[15px] tabular text-ink">
              {((run.predictions[0]?.confidence ?? 0) * 100).toFixed(2)}%
            </p>
            <p className="font-mono text-[9.5px] text-ink-faint">
              {run.predictions[0]?.subject} · {formatMs(run.inferenceMs)}
            </p>
            <Meter
              value={(run.predictions[0]?.confidence ?? 0) * 100}
              tone={run.model === "mobilenet_v2" ? "scan" : "seal"}
              className="mt-1.5"
            />
          </div>
        ))}
      </div>
      <p className="mt-2 font-mono text-[9.5px] text-ink-faint">
        confidence spread {record.consensus.spread.toFixed(4)} · merged top candidate{" "}
        {record.consensus.subject}
      </p>
    </div>
  );
}
