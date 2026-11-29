"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Database, RefreshCw } from "lucide-react";
import { Badge, Meter } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn, formatBytes } from "@/lib/utils";
import { MODEL_FILES, MODELS, type ModelId } from "@/lib/models";
import type { ScanMode, useScanner } from "@/hooks/use-scanner";

type Scanner = ReturnType<typeof useScanner>;

const STATUS_COPY: Record<string, { label: string; tone: "neutral" | "scan" | "good" | "warn" | "crit" }> = {
  idle: { label: "not loaded", tone: "neutral" },
  downloading: { label: "downloading", tone: "scan" },
  initialising: { label: "initialising", tone: "scan" },
  cached: { label: "cached", tone: "good" },
  error: { label: "error", tone: "crit" },
};

export function EnginePanel({ scanner }: { scanner: Scanner }) {
  const { assets, progress } = scanner;
  const [rechecking, setRechecking] = React.useState(false);

  const ids: ModelId[] = ["mobilenet_v2", "resnet50"];

  async function refreshAssets() {
    setRechecking(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 240));
      window.location.reload();
    } finally {
      setRechecking(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="mono-label">model engines</p>
        <button
          type="button"
          onClick={refreshAssets}
          className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint transition-colors hover:text-ink"
        >
          <RefreshCw className={cn("h-3 w-3", rechecking && "animate-spin")} />
          recheck bucket
        </button>
      </div>

      {ids.map((id) => {
        const asset = assets?.models[id];
        const state = progress[id];
        const tone = STATUS_COPY[state.status] ?? STATUS_COPY.idle;
        const available = asset?.available ?? false;
        return (
          <div key={id} className="rounded-lg border border-line bg-canvas-deep/40 p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] text-ink">
                  {MODELS[id].name}{" "}
                  <span className="text-ink-faint">· {MODELS[id].role}</span>
                </p>
                <p className="font-mono text-[9.5px] text-ink-faint">
                  {MODELS[id].file} · {MODELS[id].sizeLabel} · {MODELS[id].quantization}
                </p>
              </div>
              {available ? (
                <Badge tone={tone.tone}>{tone.label}</Badge>
              ) : (
                <Badge tone="warn">awaiting upload</Badge>
              )}
            </div>

            {available ? (
              <div className="mt-2">
                <Meter
                  value={state.ratio * 100}
                  tone={state.status === "cached" || state.ratio >= 1 ? "good" : "scan"}
                />
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                  {state.status === "cached"
                    ? "served from browser cache"
                    : state.ratio >= 1
                      ? `ready · ${asset && asset.bytes ? formatBytes(asset.bytes, 1) : MODELS[id].sizeLabel}`
                      : `${(state.ratio * 100).toFixed(0)}% of ${asset && asset.bytes ? formatBytes(asset.bytes, 1) : MODELS[id].sizeLabel}`}
                </p>
                {state.message ? (
                  <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-crit">
                    {state.message}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-1.5 font-mono text-[9.5px] leading-relaxed text-ink-faint">
                Upload to the public <span className="text-ink-muted">models</span> bucket and
                press recheck.
              </p>
            )}
          </div>
        );
      })}

      <div className="rounded-lg border border-line bg-canvas-deep/30 p-2.5">
        <div className="flex items-center gap-1.5">
          <Database className="h-3 w-3 text-ink-faint" />
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
            bucket {assets?.bucket ?? "models"}
          </p>
        </div>
        <ul className="mt-1.5 space-y-1">
          {[MODEL_FILES.light, MODEL_FILES.heavy, MODEL_FILES.labels, MODEL_FILES.metrics].map(
            (file) => {
              const isModel = file === MODEL_FILES.light || file === MODEL_FILES.heavy;
              const present = isModel
                ? file === MODEL_FILES.light
                  ? assets?.models.mobilenet_v2.available
                  : assets?.models.resnet50.available
                : file === MODEL_FILES.labels
                  ? assets?.labelMapAvailable
                  : assets?.metricsAvailable;
              return (
                <li key={file} className="flex items-center gap-1.5 font-mono text-[9.5px]">
                  {present ? (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-good" />
                  ) : isModel ? (
                    <AlertTriangle className="h-3 w-3 shrink-0 text-warn" />
                  ) : (
                    <CircleDashed className="h-3 w-3 shrink-0 text-ink-faint" />
                  )}
                  <span className={present ? "text-ink-muted" : "text-ink-faint"}>{file}</span>
                </li>
              );
            },
          )}
        </ul>
        {!assets?.models.mobilenet_v2.available ? (
          <p className="mt-2 rounded border border-warn/30 bg-warn/10 px-2 py-1.5 font-mono text-[9px] leading-relaxed text-warn">
            CLAHE preview and the full interface stay live while the weights are missing. Inference
            switches on the moment the files land in the bucket.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Preference and threshold controls. */
export function ControlPanel({
  scanner,
  onRun,
  onSave,
  saving,
  canSave,
  signedIn,
  compact = false,
}: {
  scanner: Scanner;
  onRun: () => void;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  signedIn: boolean;
  /** The action bar variant: one row, engine choice behind a disclosure. */
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="sr-only" htmlFor="engine-mode">
          Execution mode
        </label>
        <select
          id="engine-mode"
          value={scanner.mode}
          onChange={(event) => scanner.setMode(event.target.value as ScanMode)}
          className="h-9 rounded-full border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-scan/60 focus:outline-none"
        >
          <option value="mobilenet_v2">Edge Fast, 9.33 MB</option>
          <option value="resnet50">Forensic Deep, 23.94 MB</option>
          <option value="consensus">Consensus, both</option>
        </select>
        <Button
          type="button"
          variant="scan"
          onClick={onRun}
          disabled={scanner.busy || !scanner.cropped || scanner.reveal !== "settled"}
          className="sweep"
        >
          {scanner.busy ? "Reading" : scanner.record ? "Run again" : "Run verification"}
        </Button>
        <Button type="button" variant="outline" onClick={onSave} disabled={!canSave || saving}>
          {saving ? "Saving" : signedIn ? "Save row" : "Sign in to save"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="mono-label mb-1.5">execution mode</p>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "mobilenet_v2", label: "Edge Fast", note: "9.33 MB" },
              { id: "resnet50", label: "Forensic Deep", note: "23.94 MB" },
              { id: "consensus", label: "Consensus", note: "both" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => scanner.setMode(option.id)}
              aria-pressed={scanner.mode === option.id}
              className={cn(
                "sweep rounded-lg border px-2 py-1.5 text-left transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px active:translate-y-0",
                scanner.mode === option.id
                  ? "border-scan/60 bg-scan/10 text-ink"
                  : "border-line bg-canvas-deep/40 text-ink-muted hover:border-line-strong",
              )}
            >
              <span className="block text-[11.5px] leading-tight">{option.label}</span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                {option.note}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className="mono-label">decision threshold</p>
          <span className="font-mono text-[11px] tabular text-ink">
            {(scanner.threshold * 100).toFixed(0)}%
          </span>
        </div>
        <input
          type="range"
          min={50}
          max={99}
          step={1}
          value={Math.round(scanner.threshold * 100)}
          onChange={(event) => scanner.setThreshold(Number(event.target.value) / 100)}
          className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-scan"
          aria-label="Decision confidence threshold"
        />
        <div className="mt-1 flex justify-between font-mono text-[9px] text-ink-faint">
          <span>50%</span>
          <span>75%</span>
          <span>99%</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Button type="button" variant="scan" onClick={onRun} disabled={scanner.busy || !scanner.cropped}>
          {scanner.busy ? "Reading" : "Run verification"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onSave}
          disabled={!canSave || saving}
        >
          {saving ? "Saving" : signedIn ? "Save to ledger" : "Sign in to save"}
        </Button>
      </div>
      {!signedIn ? (
        <p className="font-mono text-[9.5px] leading-relaxed text-ink-faint">
          Guests can scan freely. Saving a row to the audit ledger needs an account.
        </p>
      ) : null}
    </div>
  );
}
