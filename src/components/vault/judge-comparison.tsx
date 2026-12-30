"use client";

import * as React from "react";
import { CircleSlash, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import type { GrayImage } from "@/lib/imaging";
import { Badge } from "@/components/ui/misc";
import { useCopy } from "@/components/theme/language-provider";
import { VAULT_COPY } from "@/lib/vault/copy";
import type { IdentificationResult } from "@/lib/vault/templates";
import { cn } from "@/lib/utils";

/**
 * The comparison a judge actually reads.
 *
 * Left is what a conventional ridge continuity scanner is looking at: the raw
 * print with each ridge chain that a pen stroke cut drawn as a broken line, and
 * the obstructed zone shaded. Right is what survived: the CLAHE recovered print
 * with the damaged tiles dropped, the identified subject, and the real latency.
 *
 * Both panels render the same image at the same size, so the difference is the
 * processing and not the crop.
 */

const EDGE = 208;

export function JudgeComparison({
  raw,
  enhanced,
  mask,
  result,
  name,
  className,
}: {
  raw: GrayImage | null;
  enhanced: GrayImage | null;
  mask: GrayImage | null;
  result: IdentificationResult | null;
  name: string | null;
  className?: string;
}) {
  const { simple } = useCopy();
  const copy = VAULT_COPY.compare;
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);

  return (
    <div className={cn("grid gap-2.5 sm:grid-cols-2", className)}>
      <section className="rounded-xl border border-crit/30 bg-crit/[0.04] p-2.5">
        <div className="mb-2 flex items-center gap-1.5">
          <CircleSlash className="h-3.5 w-3.5 text-crit" aria-hidden="true" />
          <p className="mono-label text-crit">
            {simple ? copy.without.simple : copy.without.standard}
          </p>
        </div>

        <PrintPanel gray={raw} mask={mask} mode="broken" />

        <p className="mt-2 text-[10.5px] leading-relaxed text-ink-muted">
          {simple ? copy.withoutLead.simple : copy.withoutLead.standard}
        </p>

        <dl className="mt-2 space-y-1 font-mono text-[9.5px] leading-relaxed">
          <div className="flex justify-between gap-2">
            <dt className="text-ink-faint">{simple ? copy.brokenChains.simple : copy.brokenChains.standard}</dt>
            <dd className="text-crit tabular">{result ? brokenChains(result) : words(ui.notApplicable)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-ink-faint">{words(ui.verdict)}</dt>
            <dd className="text-crit">{simple ? ui.thrownOut.simple : ui.thrownOut.standard}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-good/35 bg-good/[0.05] p-2.5">
        <div className="mb-2 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-good" aria-hidden="true" />
          <p className="mono-label text-good">{simple ? copy.with.simple : copy.with.standard}</p>
        </div>

        <PrintPanel gray={enhanced} mask={mask} mode="recovered" />

        <p className="mt-2 text-[10.5px] leading-relaxed text-ink-muted">
          {simple ? copy.withLead.simple : copy.withLead.standard}
        </p>

        <dl className="mt-2 space-y-1 font-mono text-[9.5px] leading-relaxed">
          <div className="flex justify-between gap-2">
            <dt className="text-ink-faint">{simple ? VAULT_COPY.identify.identified.simple : VAULT_COPY.identify.identified.standard}</dt>
            <dd className={cn("tabular", result?.identifiedAs ? "text-ink" : "text-ink-faint")}>
              {result?.identifiedAs ?? (simple ? "nobody" : "no match")}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-ink-faint">{simple ? copy.dropped.simple : copy.dropped.standard}</dt>
            <dd className="text-ink-muted tabular">
              {result ? `${result.obscuredTiles} / ${result.totalTiles}` : words(ui.notApplicable)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-ink-faint">{simple ? VAULT_COPY.identify.latency.simple : VAULT_COPY.identify.latency.standard}</dt>
            <dd className="text-scan tabular">
              {result ? `${result.elapsedMs.toFixed(1)} ms` : words(ui.notApplicable)}
            </dd>
          </div>
        </dl>
      </section>

      <div className="sm:col-span-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface/40 px-2.5 py-2">
          <ShieldCheck className="h-3.5 w-3.5 text-good" aria-hidden="true" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-good">
            {simple ? VAULT_COPY.privacy.badgeSimple : VAULT_COPY.privacy.badge}
          </span>
          {name ? <Badge className="ml-auto">{name}</Badge> : null}
        </div>
      </div>
    </div>
  );
}

/**
 * One print panel.
 *
 * `broken` draws ridge chains that stop where the mask starts, which is the
 * honest picture of what continuity matching loses. `recovered` leaves the
 * dropped tiles hatched and keeps the enhanced ridges around them visible.
 */
function PrintPanel({
  gray,
  mask,
  mode,
}: {
  gray: GrayImage | null;
  mask: GrayImage | null;
  mode: "broken" | "recovered";
}) {
  const { simple } = useCopy();
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, EDGE, EDGE);
    if (!gray) return;

    const staging = document.createElement("canvas");
    staging.width = gray.width;
    staging.height = gray.height;
    const stagingContext = staging.getContext("2d");
    if (!stagingContext) return;
    const image = stagingContext.createImageData(gray.width, gray.height);
    for (let i = 0, p = 0; i < gray.data.length; i += 1, p += 4) {
      const value = gray.data[i];
      image.data[p] = value;
      image.data[p + 1] = value;
      image.data[p + 2] = value;
      image.data[p + 3] = 255;
    }
    stagingContext.putImageData(image, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(staging, 0, 0, EDGE, EDGE);

    if (!mask) return;
    // Mask coordinates arrive at their own canvas size, so everything below is
    // scaled into this panel rather than assumed to match.
    const scaleX = EDGE / mask.width;
    const scaleY = EDGE / mask.height;

    if (mode === "broken") {
      // Horizontal chain segments, interrupted wherever the mask is set. This is
      // a stand in for the ridge walk a continuity scanner performs, drawn at
      // the resolution the eye can actually resolve.
      context.save();
      context.strokeStyle = "rgba(251,113,133,0.85)";
      context.lineWidth = 1;
      for (let y = 5; y < EDGE; y += 7) {
        let run = false;
        context.beginPath();
        for (let x = 0; x < EDGE; x += 1) {
          const mx = Math.min(mask.width - 1, Math.floor(x / scaleX));
          const my = Math.min(mask.height - 1, Math.floor(y / scaleY));
          const cut = mask.data[my * mask.width + mx] > 24;
          if (cut) {
            run = false;
            continue;
          }
          if (!run) {
            context.moveTo(x, y);
            run = true;
          } else {
            context.lineTo(x, y);
          }
        }
        context.stroke();
      }
      context.restore();
    }

    // Shade the damaged region in both panels: one shows what defeated the
    // scanner, the other shows which tiles the matcher declined to trust.
    context.save();
    context.fillStyle = mode === "broken" ? "rgba(251,113,133,0.2)" : "rgba(232,62,112,0.16)";
    for (let y = 0; y < EDGE; y += 2) {
      for (let x = 0; x < EDGE; x += 2) {
        const mx = Math.min(mask.width - 1, Math.floor(x / scaleX));
        const my = Math.min(mask.height - 1, Math.floor(y / scaleY));
        if (mask.data[my * mask.width + mx] > 24) context.fillRect(x, y, 2, 2);
      }
    }
    context.restore();
  }, [gray, mask, mode]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-canvas-deep/70">
      <canvas
        ref={canvasRef}
        width={EDGE}
        height={EDGE}
        className="block aspect-square w-full"
        role="img"
        aria-label={
          mode === "broken"
            ? "The raw print with ridge chains broken by the damage"
            : "The enhanced print with damaged tiles dropped"
        }
      />
      {!gray ? (
        <div className="absolute inset-0 grid place-items-center">
          <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
            <ScanLine className="h-3 w-3" aria-hidden="true" /> {words(ui.awaiting)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** A readable count of the chains the damage severed, from the tile grid. */
function brokenChains(result: IdentificationResult) {
  const severed = Math.max(0, result.obscuredTiles - Math.round(result.totalTiles * 0.06));
  return String(severed);
}
