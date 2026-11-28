"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The Retraced emblem: three concentric ridge arcs cut by a single optical
 * scan meridian, with a termination node at the core.
 *
 * Drawn from arcs rather than a raster mark so it inherits currentColor and
 * therefore repaints with every one of the four themes. The dash run travels
 * on hover, which reads as a ridge being traced.
 */
export function RidgeEmblem({
  size = 26,
  className,
  animate = true,
}: {
  size?: number;
  className?: string;
  animate?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className={cn("wordmark-emblem", className)}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        {/* optical scan meridian */}
        <path d="M20 3v34" strokeWidth="0.9" strokeOpacity="0.35" strokeDasharray="2 4" />
        {/* three ridge arcs, opening outward like a print core */}
        <path
          className={animate ? "wordmark-arc" : undefined}
          d="M11.5 30.5a10.2 10.2 0 0 1 0-21"
          strokeWidth="1.6"
        />
        <path
          className={animate ? "wordmark-arc" : undefined}
          d="M16 27a6.4 6.4 0 0 1 0-14"
          strokeWidth="1.6"
          strokeOpacity="0.82"
        />
        <path
          className={animate ? "wordmark-arc" : undefined}
          d="M20.6 23.6a3 3 0 0 1 0-7.2"
          strokeWidth="1.6"
          strokeOpacity="0.62"
        />
      </g>
      {/* core termination node */}
      <circle cx="20.6" cy="20" r="1.9" fill="currentColor" />
      <circle cx="20.6" cy="20" r="4.4" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.45" />
    </svg>
  );
}

/**
 * The bespoke Retraced wordmark.
 *
 * Letters are set in the display face and tightened optically, the scanline
 * accent is clipped across the left of the lockup, and the terminal letter
 * carries a ridge node that anchors the type to the emblem beside it.
 *
 * This is a wordmark, not a heading: size is controlled by the caller through
 * a font-size, so it stays proportionate in the navbar and in the footer.
 */
export function RetracedWordmark({
  size = 17,
  showEmblem = true,
  className,
}: {
  size?: number;
  showEmblem?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("wordmark", className)}>
      {showEmblem ? <RidgeEmblem size={Math.round(size * 1.42)} /> : null}
      <span className="wordmark-type" style={{ fontSize: size }}>
        <span className="wordmark-scan" aria-hidden="true" />
        <span aria-hidden="true">R</span>
        <span aria-hidden="true">e</span>
        <span aria-hidden="true">t</span>
        <span aria-hidden="true">r</span>
        <span aria-hidden="true">a</span>
        <span aria-hidden="true">c</span>
        <span aria-hidden="true">e</span>
        <span className="wordmark-node" aria-hidden="true">
          d
        </span>
      </span>
      <span className="sr-only">Retraced</span>
    </span>
  );
}
