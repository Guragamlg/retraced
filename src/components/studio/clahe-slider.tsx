"use client";

import * as React from "react";
import { MoveHorizontal } from "lucide-react";
import { grayToCanvas, type GrayImage } from "@/lib/imaging";
import { cn } from "@/lib/utils";

/**
 * Before and after comparison. Both layers are drawn from real pixel data at
 * the same size, so dragging the handle reveals genuine CLAHE output.
 */
export function ClaheCompare({
  raw,
  enhanced,
  enabled,
  className,
}: {
  raw: GrayImage | null;
  enhanced: GrayImage | null;
  enabled: boolean;
  className?: string;
}) {
  const [split, setSplit] = React.useState(52);
  const [dragging, setDragging] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const rawCanvasRef = React.useRef<HTMLCanvasElement>(null);
  const enhancedCanvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = rawCanvasRef.current;
    if (!canvas || !raw) return;
    const source = grayToCanvas(raw, 360, 360);
    canvas.width = 360;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(source as CanvasImageSource, 0, 0);
  }, [raw]);

  React.useEffect(() => {
    const canvas = enhancedCanvasRef.current;
    if (!canvas || !enhanced) return;
    const source = grayToCanvas(enhanced, 360, 360);
    canvas.width = 360;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(source as CanvasImageSource, 0, 0);
  }, [enhanced]);

  const updateFromClientX = React.useCallback((clientX: number) => {
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const ratio = ((clientX - bounds.left) / bounds.width) * 100;
    setSplit(Math.min(98, Math.max(2, ratio)));
  }, []);

  React.useEffect(() => {
    if (!dragging) return;
    const onMove = (event: PointerEvent) => updateFromClientX(event.clientX);
    const onUp = () => setDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging, updateFromClientX]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") setSplit((value) => Math.max(2, value - 4));
    if (event.key === "ArrowRight") setSplit((value) => Math.min(98, value + 4));
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative aspect-square w-full select-none overflow-hidden rounded-lg border border-line bg-canvas-deep",
        className,
      )}
    >
      <canvas
        ref={rawCanvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ filter: "contrast(1.02)" }}
        aria-label="Fingerprint before CLAHE enhancement"
      />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      >
        <canvas
          ref={enhancedCanvasRef}
          className="absolute inset-0 h-full w-full"
          style={{ opacity: enabled ? 1 : 0, transition: "opacity 240ms ease" }}
          aria-label="Fingerprint after CLAHE enhancement"
        />
      </div>

      {/* Labels */}
      <div className="pointer-events-none absolute left-2 top-2 rounded border border-line/70 bg-canvas/70 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint backdrop-blur-sm">
        raw
      </div>
      <div className="pointer-events-none absolute right-2 top-2 rounded border border-line/70 bg-canvas/70 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-scan backdrop-blur-sm">
        {enabled ? "clahe 2.0" : "clahe off"}
      </div>

      {/* Handle */}
      <div
        className="absolute inset-y-0 z-10 w-px bg-scan/80"
        style={{ left: `${split}%` }}
      >
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onKeyDown={onKeyDown}
          aria-label="Comparison split position"
          aria-valuemin={2}
          aria-valuemax={98}
          aria-valuenow={Math.round(split)}
          role="slider"
          className="absolute left-1/2 top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border border-scan/60 bg-canvas text-scan shadow-lg"
        >
          <MoveHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      {!raw ? (
        <div className="absolute inset-0 grid place-items-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
            awaiting capture
          </p>
        </div>
      ) : null}
    </div>
  );
}
