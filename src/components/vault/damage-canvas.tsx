"use client";

import * as React from "react";
import { Eraser, RotateCcw, Undo2 } from "lucide-react";
import type { GrayImage } from "@/lib/imaging";
import { VAULT_COPY } from "@/lib/vault/copy";
import { useCopy } from "@/components/theme/language-provider";
import { cn } from "@/lib/utils";

/**
 * The damage canvas.
 *
 * Two canvases stacked in one frame. The bottom one is the print. The top one
 * holds the mask and nothing else: pen strokes in solid accent, hidden blocks in
 * a hatch. The mask is what the matcher reads, so what the operator sees drawn
 * is exactly what the comparison skips.
 *
 * Pointer events only, with `setPointerCapture`, so a mouse, a stylus and a
 * thumb all behave the same and a stroke that leaves the canvas still finishes.
 */

const CANVAS_EDGE = 320;

export type DamageTool = "pen" | "hide" | "erase" | "smudge";

export type DamageSnapshot = {
  /** 0..1 share of the print area painted or hidden. */
  obstructed: number;
  /** Binary mask at canvas resolution, 255 where evidence must be ignored. */
  mask: GrayImage;
  strokes: number;
};

type Stroke =
  | { kind: "pen" | "smudge"; points: Array<[number, number]>; width: number }
  | { kind: "hide"; rect: [number, number, number, number] }
  | { kind: "erase"; points: Array<[number, number]>; width: number };

export function DamageCanvas({
  gray,
  tool,
  brush,
  onChange,
  className,
  children,
}: {
  gray: GrayImage | null;
  tool: DamageTool;
  brush: number;
  onChange: (snapshot: DamageSnapshot) => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const { simple } = useCopy();
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);
  const printRef = React.useRef<HTMLCanvasElement | null>(null);
  const maskRef = React.useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = React.useState<Stroke[]>([]);
  const [draft, setDraft] = React.useState<Stroke | null>(null);
  const [obstructed, setObstructed] = React.useState(0);

  // Marks belong to the print they were drawn on. A new print starts clean, or
  // the operator inherits a scribble over ridges they have never seen.
  const printRef0 = React.useRef<GrayImage | null>(null);
  React.useEffect(() => {
    if (printRef0.current === gray) return;
    printRef0.current = gray;
    setStrokes([]);
    setDraft(null);
  }, [gray]);

  // The mask is rendered from the stroke list, never accumulated on the canvas
  // directly. That is what makes undo exact instead of a slightly wrong redraw.
  React.useEffect(() => {
    const canvas = maskRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);

    const all = draft ? [...strokes, draft] : strokes;
    for (const stroke of all) {
      if (stroke.kind === "pen" || stroke.kind === "smudge") {
        paintStroke(
          context,
          stroke.points,
          stroke.width * (stroke.kind === "smudge" ? 2.5 : 1),
          stroke.kind === "smudge" ? "rgba(160,180,205,0.5)" : "rgba(0,229,255,0.55)",
          255,
        );
      } else if (stroke.kind === "erase") {
        context.save();
        context.globalCompositeOperation = "destination-out";
        paintStroke(context, stroke.points, stroke.width * 1.6, "rgba(0,0,0,1)", 255);
        context.restore();
      } else if (stroke.kind === "hide") {
        const [x, y, w, h] = stroke.rect;
        context.fillStyle = "rgba(232,62,112,0.28)";
        context.fillRect(x, y, w, h);
        context.save();
        context.strokeStyle = "rgba(232,62,112,0.85)";
        context.lineWidth = 2;
        context.setLineDash([6, 5]);
        context.strokeRect(x, y, w, h);
        context.restore();
        // Hatch, so a hidden region reads as "no data" rather than "dark print".
        context.save();
        context.beginPath();
        context.rect(x, y, w, h);
        context.clip();
        context.strokeStyle = "rgba(232,62,112,0.35)";
        context.lineWidth = 1;
        for (let offset = -h; offset < w; offset += 9) {
          context.beginPath();
          context.moveTo(x + offset, y + h);
          context.lineTo(x + offset + h, y);
          context.stroke();
        }
        context.restore();
      }
    }

    // Count from the alpha channel of the mask itself, so the percentage the
    // operator reads is measured, not estimated from stroke lengths.
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let painted = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 24) painted += 1;
    const ratio = painted / (canvas.width * canvas.height);
    setObstructed(ratio);
  }, [strokes, draft]);

  // Publish to the parent after the paint, so the number in the header and the
  // pixels in the mask can never disagree.
  React.useEffect(() => {
    const canvas = maskRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const mask = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) mask[p] = data[i + 3] > 24 ? 255 : 0;
    onChange({
      obstructed,
      mask: { width: canvas.width, height: canvas.height, data: mask },
      strokes: strokes.length,
    });
    // Intentionally keyed on the stroke list and the measured ratio, not on the
    // onChange identity, which a parent may recreate every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obstructed, strokes]);

  // The print layer only changes when the print does.
  React.useEffect(() => {
    const canvas = printRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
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
    context.drawImage(staging, 0, 0, canvas.width, canvas.height);
  }, [gray]);

  const position = (event: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    ];
  };

  const hideStart = React.useRef<[number, number] | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!gray) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const [x, y] = position(event);
    if (tool === "hide") {
      hideStart.current = [x, y];
      setDraft({ kind: "hide", rect: [x, y, 0, 0] });
      return;
    }
    setDraft({ kind: tool, points: [[x, y]], width: brush });
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draft) return;
    const [x, y] = position(event);
    if (draft.kind === "hide") {
      const [sx, sy] = hideStart.current ?? [x, y];
      setDraft({
        kind: "hide",
        rect: [Math.min(sx, x), Math.min(sy, y), Math.abs(x - sx), Math.abs(y - sy)],
      });
      return;
    }
    setDraft({ ...draft, points: [...draft.points, [x, y]] });
  };

  const onPointerUp = () => {
    if (!draft) return;
    if (draft.kind === "hide") {
      // A click rather than a drag means the operator meant a block, so give
      // them a square of the current brush size instead of a zero area rect.
      if (draft.rect[2] < 6 || draft.rect[3] < 6) {
        const [sx, sy] = hideStart.current ?? [0, 0];
        const edge = brush * 6;
        setStrokes((current) => [...current, { kind: "hide", rect: [sx - edge / 2, sy - edge / 2, edge, edge] }]);
      } else {
        setStrokes((current) => [...current, draft]);
      }
    } else {
      setStrokes((current) => [...current, draft]);
    }
    hideStart.current = null;
    setDraft(null);
  };

  const undo = () => setStrokes((current) => current.slice(0, -1));
  const reset = () => {
    setStrokes([]);
    setDraft(null);
  };

  const preset = (kind: "crossout" | "hide25" | "hide40" | "aged") => {
    const c = CANVAS_EDGE;
    if (kind === "crossout") {
      setStrokes([
        { kind: "pen", points: [[c * 0.16, c * 0.34], [c * 0.84, c * 0.62]], width: 13 },
        { kind: "pen", points: [[c * 0.3, c * 0.78], [c * 0.72, c * 0.2]], width: 13 },
      ]);
      return;
    }
    if (kind === "aged") {
      const cracks: Stroke[] = Array.from({ length: 12 }, (_, index) => {
        const x = c * (0.16 + (index % 4) * 0.19);
        const y = c * (0.18 + Math.floor(index / 4) * 0.22);
        const drift = index % 2 === 0 ? 1 : -1;
        return { kind: "pen", points: [[x, y], [x + 4 * drift, y + 9], [x - 2 * drift, y + 17]], width: 3.5 };
      });
      setStrokes(cracks);
      return;
    }
    const share = kind === "hide25" ? 0.25 : 0.4;
    // A block from one edge, its width set so the block covers exactly the share
    // the preset advertises. The readout below is measured from the mask, so the
    // two agree even after the operator draws more on top.
    setStrokes([{ kind: "hide", rect: [0, 0, Math.round(c * share), c] }]);
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative overflow-hidden rounded-xl border border-line bg-canvas-deep/70">
        <canvas
          ref={printRef}
          width={CANVAS_EDGE}
          height={CANVAS_EDGE}
          className="block aspect-square w-full"
          aria-label={gray ? words(ui.awaiting) : words(ui.loadFirst)}
          role="img"
        />
        <canvas
          ref={maskRef}
          width={CANVAS_EDGE}
          height={CANVAS_EDGE}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn(
            "absolute inset-0 block aspect-square w-full touch-none",
            gray ? (tool === "erase" ? "cursor-cell" : "cursor-crosshair") : "cursor-not-allowed",
          )}
          aria-label={words({ standard: "Damage layer. Draw ink, hide a region, or erase.", simple: "Damage layer. Draw with ink, cover a part, or rub it out." })}
          role="application"
        />
        {!gray ? (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-faint">
              {words(ui.loadFirst)}
            </p>
          </div>
        ) : null}
        {children}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => preset("crossout")}
          className="rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          {words(ui.penCrossout)}
        </button>
        <button
          type="button"
          onClick={() => preset("hide25")}
          className="rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          {words(ui.hide25)}
        </button>
        <button
          type="button"
          onClick={() => preset("hide40")}
          className="rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          {words(ui.hide40)}
        </button>
        <button
          type="button"
          onClick={() => preset("aged")}
          className="rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          {words(ui.agedSkin)}
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={undo}
          disabled={!strokes.length}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          <Undo2 className="h-3 w-3" aria-hidden="true" /> {words(ui.undo)}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={!strokes.length}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" /> {words(ui.reset)}
        </button>
      </div>

      <p className="font-mono text-[10px] text-ink-faint" aria-live="polite">
        <Eraser className="mr-1 inline h-3 w-3 align-[-1px]" aria-hidden="true" />
        {words(ui.obstructedArea)} {(obstructed * 100).toFixed(1)}% · {strokes.length}{" "}
        {strokes.length === 1 ? words(ui.mark) : words(ui.marks)}
      </p>
    </div>
  );
}

function paintStroke(
  context: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  width: number,
  colour: string,
  alpha: number,
) {
  if (!points.length) return;
  context.save();
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.globalAlpha = alpha / 255;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) context.lineTo(points[i][0], points[i][1]);
  // A single tap should still leave a dot rather than nothing at all.
  if (points.length === 1) context.lineTo(points[0][0] + 0.01, points[0][1]);
  context.stroke();
  context.restore();
}
