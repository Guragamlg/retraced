"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, ImagePlus, ScanLine } from "lucide-react";
import { useScanner } from "@/hooks/use-scanner";
import { HandReveal } from "@/components/studio/hand-reveal";
import { Button } from "@/components/ui/button";
import { Badge, Meter, Spinner } from "@/components/ui/misc";
import { formatMs } from "@/lib/utils";
import { cn } from "@/lib/utils";

/**
 * Embedded scanner on the landing page. Same pipeline and the same reveal as
 * the workbench, trimmed to one action so a visitor can test the claim in two
 * clicks.
 */
export function QuickScanPreview() {
  const scanner = useScanner();
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const ready = Boolean(scanner.cropped);
  const record = scanner.record;
  const modelMissing =
    scanner.assets !== null &&
    (!scanner.assets.models.mobilenet_v2.available || !scanner.assets.models.resnet50.available);

  async function runQuick() {
    await scanner.requestRun("mobilenet_v2");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void scanner.loadSource(file);
          }}
          className={cn(
            "relative overflow-hidden rounded-xl border bg-surface/60 p-3 transition-colors",
            dragging ? "border-scan/70 bg-scan/5" : "border-line",
          )}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="order-2 flex flex-col gap-2 sm:order-1">
              <p className="text-[14px] leading-relaxed text-ink">
                {record
                  ? "The print is read. The receipt below carries the hash."
                  : scanner.cropped
                    ? "Captured. Run the engine when you are ready."
                    : "Drop a print, choose a file, or start from a bundled sample."}
              </p>
              <p className="text-[12.5px] leading-relaxed text-ink-muted">
                Decoded, equalised and turned into a tensor inside this tab. Nothing is uploaded,
                including to our own Supabase project.
              </p>
              {scanner.cropped ? (
                <p className="font-mono text-[10px] text-ink-faint">
                  {scanner.sourceLabel} · {scanner.cropped.width} px square
                </p>
              ) : null}
            </div>
            <div className="order-1 mx-auto w-[168px] sm:order-2 sm:mx-0">
              <HandReveal
                gray={scanner.cropped}
                phase={scanner.reveal}
                onSettled={scanner.settle}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/bmp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void scanner.loadSource(file);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="subtle"
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Choose a print
            </Button>
            <Button
              type="button"
              size="sm"
              variant="scan"
              onClick={runQuick}
              disabled={!ready || scanner.busy || scanner.reveal !== "settled"}
            >
              {scanner.busy ? <Spinner /> : <ScanLine className="h-3.5 w-3.5" />}
              {scanner.busy ? "Reading ridges" : "Verify on this device"}
            </Button>
            <Link
              href="/studio"
              className="ml-auto inline-flex items-center gap-1 text-[12px] text-ink-muted transition-colors hover:text-ink"
            >
              Full workbench
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {scanner.samplePrints.slice(0, 4).map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => void scanner.loadSample(sample)}
                className="rounded border border-line px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint transition-colors hover:border-scan/50 hover:text-scan"
              >
                {sample.id.replace("sample-", "print ")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="card-surface top-light flex h-full flex-col p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">result</p>
            {record ? (
              <Badge tone={record.status === "verified" ? "good" : "warn"}>
                {record.status === "verified" ? "verified" : "below threshold"}
              </Badge>
            ) : (
              <Badge>idle</Badge>
            )}
          </div>

          {scanner.error ? (
            <p className="mt-4 rounded-lg border border-warn/40 bg-warn/10 p-3 text-[12.5px] leading-relaxed text-warn">
              {scanner.error}
            </p>
          ) : null}

          {!scanner.error && !record ? (
            <div className="mt-4 flex flex-1 flex-col justify-center gap-2">
              <p className="text-[13px] leading-relaxed text-ink-muted">
                The top five candidates, the latency and the privacy counter appear here.
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                {scanner.reveal === "scanning"
                  ? "revealing the print"
                  : scanner.reveal === "settled"
                    ? "ready to read"
                    : "waiting for a capture"}
              </p>
            </div>
          ) : null}

          {record ? (
            <div className="mt-4 flex flex-1 flex-col gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                  subject
                </p>
                <p className="font-display text-lg font-medium text-ink">
                  {record.predictedSubject}
                </p>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                    confidence
                  </span>
                  <span className="font-mono text-[13px] tabular text-ink">
                    {(record.confidence * 100).toFixed(2)}%
                  </span>
                </div>
                <Meter
                  value={record.confidence * 100}
                  tone={record.status === "verified" ? "good" : "warn"}
                  className="mt-1.5"
                />
              </div>
              <dl className="grid grid-cols-2 gap-2 font-mono text-[10.5px]">
                <div className="rounded border border-line px-2 py-1.5">
                  <dt className="text-ink-faint">inference</dt>
                  <dd className="tabular text-ink">{formatMs(record.inferenceMs)}</dd>
                </div>
                <div className="rounded border border-line px-2 py-1.5">
                  <dt className="text-ink-faint">preprocess</dt>
                  <dd className="tabular text-ink">{formatMs(record.preprocessingMs)}</dd>
                </div>
                <div className="rounded border border-line px-2 py-1.5">
                  <dt className="text-ink-faint">tensor</dt>
                  <dd className="tabular text-ink">
                    1 x {record.inputSize} x {record.inputSize} x 3
                  </dd>
                </div>
                <div className="rounded border border-line px-2 py-1.5">
                  <dt className="text-ink-faint">uploaded</dt>
                  <dd className="tabular text-good">0 B</dd>
                </div>
              </dl>
              <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
                  hash {record.hash.slice(0, 12)}
                </p>
                <Link
                  href="/studio"
                  className="text-[12px] text-scan underline-offset-4 hover:underline"
                >
                  Open receipt
                </Link>
              </div>
            </div>
          ) : null}

          {modelMissing && !record ? (
            <p className="mt-3 rounded-lg border border-line bg-canvas-deep/50 p-2.5 font-mono text-[10px] leading-relaxed text-ink-faint">
              Awaiting model weights in Supabase{" "}
              <span className="text-ink-muted">models</span> bucket. Upload the two
              .onnx files to switch the engines on.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
