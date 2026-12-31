"use client";

import * as React from "react";
import type { GrayImage } from "@/lib/imaging";
import { greyToMaskUrl } from "@/lib/print-mask";
import { cn } from "@/lib/utils";
import { RealisticOpticalHand } from "@/components/studio/realistic-optical-hand";
import { microHaptic, playShutterClick, startOpticalHum } from "@/lib/acoustics";

/**
 * Hand reveal.
 *
 * A scan arrives as a greyscale frame. This draws an empty hand outline, then a
 * beam crosses the fingertip and the print paints in behind it, ridge by ridge,
 * until the hand carries a complete fingerprint. The caller starts inference
 * only after the reveal finishes, so a result never appears before its print.
 *
 * The animation is one rAF loop writing a single custom property. Every frame is
 * a paint-level clip and a compositor translate, so React does not render during
 * the reveal and the same choreography holds on a phone.
 */

export type RevealPhase = "empty" | "scanning" | "settled";

/** The core of the print, in the same 400 by 580 space, where the reticle sits. */
const TIP = { x: 200, y: 246, r: 52 };

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

export function HandReveal({
  gray,
  phase,
  label,
  onSettled,
  className,
}: {
  /** Latest capture. Null renders the empty hand. */
  gray: GrayImage | null;
  phase: RevealPhase;
  /** Short caption under the palm, for example the reader that produced it. */
  label?: string;
  /** Fired once, when the reveal reaches the heel of the hand. */
  onSettled?: () => void;
  className?: string;
}) {
  const [mask, setMask] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const settledRef = React.useRef(false);
  // The loop closes over the callback for this capture only. Keeping it in a ref
  // means a new inline callback on the parent's next render cannot restart a
  // reveal that is already halfway down the hand.
  const settledHandler = React.useRef(onSettled);
  settledHandler.current = onSettled;

  // Turning the capture into an alpha mask keeps the print theme-aware (CSS
  // paints the accent colour through the mask) and lets every later frame be a
  // bitmap copy. It runs off the critical path.
  React.useEffect(() => {
    if (!gray) {
      setMask(null);
      setReady(false);
      return;
    }
    let active = true;
    const run = () => {
      if (!active) return;
      setMask(greyToMaskUrl(gray));
      setReady(true);
    };
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(run, { timeout: 180 });
      return () => {
        active = false;
        cancelIdleCallback(handle);
      };
    }
    const handle = window.setTimeout(run, 12);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [gray]);

  // The reveal loop. It writes `--beam` to one element and nothing else.
  React.useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    if (phase !== "scanning") {
      stage.style.setProperty("--beam", phase === "settled" ? "1" : "0");
      if (phase === "settled" && !settledRef.current) {
        settledRef.current = true;
        settledHandler.current?.();
      }
      return;
    }

    settledRef.current = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      stage.style.setProperty("--beam", "1");
      settledRef.current = true;
      settledHandler.current?.();
      return;
    }
    playShutterClick();
    microHaptic();
    const stopHum = startOpticalHum();
    const duration = 900;
    let start = 0;
    let frame = 0;

    const tick = (now: number) => {
      if (!start) start = now;
      const elapsed = Math.min(1, (now - start) / duration);
      // Slow off the first ridge, slower into the heel: the eye follows the ink.
      const eased = 1 - Math.pow(1 - elapsed, 2.1);
      stage.style.setProperty("--beam", eased.toFixed(4));
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        settledRef.current = true;
        settledHandler.current?.();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); stopHum(); };
  }, [phase, gray]);

  const dots = React.useMemo(
    () =>
      Array.from({ length: 24 }, (_, index) => {
        const angle = (index / 24) * Math.PI * 2;
        return {
          x: TIP.x + Math.cos(angle) * TIP.r,
          y: TIP.y + Math.sin(angle) * TIP.r * 0.88,
        };
      }),
    [],
  );

  return (
    <div className={cn("relative", className)}>
      <div
        ref={stageRef}
        className={cn(
          "hand-stage relative aspect-[400/580] w-full",
          phase === "scanning" && "is-scanning",
          phase === "settled" && "is-settled",
        )}
        style={{ "--beam": phase === "settled" ? 1 : 0 } as Vars}
      >
        <svg
          viewBox="0 0 400 580"
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={
            phase === "empty"
              ? "An empty hand outline, waiting for a fingerprint"
              : phase === "scanning"
                ? "A fingerprint drawing itself onto the palm"
                : "A fingerprint rendered on the palm, ready to read"
          }
        >
          <RealisticOpticalHand x={0} y={0} side="right" phase={phase} className="h-full w-full hand-outline" />

          {/* The press point. Twenty-four ticks around the fingertip read as an
              instrument looking for a finger rather than a decoration. */}
          <g className="hand-tip">
            {dots.map((dot, index) => (
              <circle key={index} cx={dot.x} cy={dot.y} r="1.4" fill="var(--scan)" />
            ))}
            <circle
              cx={TIP.x}
              cy={TIP.y}
              r={TIP.r * 0.6}
              fill="none"
              stroke="var(--scan)"
              strokeWidth="1"
              strokeDasharray="2 7"
            />
          </g>

          {phase === "settled" ? (
            <circle
              cx={TIP.x}
              cy={TIP.y}
              r={TIP.r * 0.82}
              fill="none"
              stroke="var(--scan)"
              strokeWidth="1.4"
              className="hand-settle"
            />
          ) : null}
        </svg>

        {/* The print uses a transparent alpha PNG as a regular image. Avoiding
            CSS image masks keeps this reveal stable in iPadOS WebKit. */}
        {mask ? (
          <div className="hand-print-layer pointer-events-none">
            <div className="hand-print-glow" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mask} alt="" aria-hidden="true" className="hand-print-ink" />
          </div>
        ) : null}

        {/* The beam. Positioned by the same custom property, so it and the clip
            can never disagree. */}
        <div className="hand-beam pointer-events-none absolute inset-x-0">
          <div className="hand-beam-glow" />
          <div className="hand-beam-line" />
        </div>
      </div>

      <p className="mt-1 h-4 text-center font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
        {label ??
          (phase === "empty"
            ? "waiting for a print"
            : phase === "scanning"
              ? "reading ridges"
              : "capture ready")}
      </p>
      {!ready && gray ? <span className="sr-only">Preparing the capture</span> : null}
    </div>
  );
}
