"use client";

import * as React from "react";
import type { GrayImage } from "@/lib/imaging";
import { greyToMaskUrl } from "@/lib/print-mask";
import { cn } from "@/lib/utils";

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

const OUTLINE =
  "M222.0 136.0 L221.7 132.0 L220.4 127.4 L218.7 123.8 L216.3 120.5 L213.5 117.7 L209.6 115.0 " +
  "L205.3 113.1 L201.4 112.2 L196.7 112.0 L192.7 112.6 L188.2 114.1 L184.7 116.0 L181.5 118.6 " +
  "L178.8 121.6 L176.7 125.0 L174.9 129.4 L174.0 136.0 L174.0 300.0 L155.0 300.0 L154.9 166.4 " +
  "L153.2 160.2 L150.0 154.7 L145.3 150.2 L139.6 147.3 L135.2 146.2 L130.7 146.0 L126.3 146.7 " +
  "L121.4 148.6 L117.7 151.0 L114.0 154.7 L111.6 158.4 L109.9 162.6 L109.0 169.0 L109.0 256.3 " +
  "L102.2 241.0 L97.9 235.4 L94.4 232.6 L90.4 230.6 L86.0 229.4 L80.9 229.0 L75.8 229.8 " +
  "L71.0 231.8 L66.8 234.7 L63.4 238.5 L60.8 243.0 L59.3 248.6 L59.1 253.7 L60.0 258.8 " +
  "L76.4 296.0 L104.6 329.1 L109.2 333.1 L110.5 338.2 L112.9 342.8 L116.2 346.7 L120.7 350.0 " +
  "L121.8 361.4 L123.4 366.1 L145.3 401.7 L148.5 405.5 L151.1 407.5 L172.2 418.1 L175.3 419.3 " +
  "L178.6 419.9 L301.8 420.0 L306.7 419.3 L328.3 408.8 L330.9 406.7 L333.2 404.2 L334.9 401.4 " +
  "L336.1 398.2 L345.5 363.6 L345.7 358.7 L342.0 320.7 L342.0 206.0 L341.1 199.9 L338.6 194.3 " +
  "L334.2 189.2 L328.4 185.7 L322.5 184.1 L316.3 184.3 L309.9 186.5 L304.4 190.4 L300.7 195.4 " +
  "L298.9 199.9 L298.0 205.4 L298.0 300.0 L285.0 300.0 L285.0 163.0 L284.3 157.3 L282.1 151.9 " +
  "L278.7 147.2 L274.2 143.5 L269.0 141.1 L263.3 140.0 L257.5 140.4 L252.0 142.3 L247.2 145.4 " +
  "L244.0 148.7 L241.6 152.4 L239.7 157.3 L239.0 161.7 L239.0 300.0 L222.0 300.0 L222.0 136.0 Z";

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
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");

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
        onSettled?.();
      }
      return;
    }

    settledRef.current = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 200 : 2200;
    let start = 0;
    let frame = 0;

    const tick = (now: number) => {
      if (!start) start = now;
      const elapsed = Math.min(1, (now - start) / duration);
      // Slow off the fingertip, slower into the heel: a reader never drops a frame.
      const eased = 1 - Math.pow(1 - elapsed, 2.1);
      stage.style.setProperty("--beam", eased.toFixed(4));
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        settledRef.current = true;
        onSettled?.();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, onSettled, gray]);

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
                ? "A fingerprint drawing itself onto the index fingertip"
                : "A fingerprint rendered on the index fingertip, ready to read"
          }
        >
          <defs>
            <filter id={`bloom-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="7" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path
            d={OUTLINE}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth="2"
            strokeLinejoin="round"
            className="hand-outline"
          />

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

        {/* The print. A coloured panel masked by the capture's own ink, clipped
            from the top down as the beam travels. A soft inner bloom fades in
            behind it so the ridges look pressed into the hand, not pasted on. */}
        {mask ? (
          <div className="hand-print-layer pointer-events-none">
            <div className="hand-print-glow" />
            <div
              className="hand-print-ink"
              style={{
                WebkitMaskImage: `url(${mask})`,
                maskImage: `url(${mask})`,
              }}
            />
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
