"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The ridge letterform.
 *
 * Six closed contours, each an inward offset of one bold geometric R. They are
 * the letter itself, not lines drawn over it, so the counter of the bowl stays
 * open and the mark reads as an R at any size. Generated once from the
 * letterform outline and committed as literal path data.
 */
const R_RIDGE_PATHS = [
  "M31.60 25.60 31.60 114.40 40.40 114.40 40.41 97.73 40.86 96.23 42.07 94.96 43.92 94.40 61.99 94.43 63.94 95.33 94.86 123.30 102.77 114.55 65.58 80.91 64.82 79.91 64.42 78.64 64.70 76.49 66.14 74.84 67.28 74.40 71.54 73.76 74.59 72.84 77.50 71.52 80.85 69.36 84.35 66.09 87.52 61.50 88.84 58.59 89.93 54.76 90.35 51.60 90.35 48.41 89.93 45.24 89.11 42.16 87.88 39.21 86.29 36.45 83.26 32.75 79.56 29.71 75.33 27.46 70.76 26.07 65.99 25.60 31.60 25.60 Z",
  "M82.57 50.90 82.11 53.75 81.11 56.43 79.60 58.86 77.65 60.95 75.33 62.63 72.72 63.81 69.94 64.47 67.08 64.57 64.25 64.11 61.57 63.11 59.14 61.60 57.05 59.65 55.37 57.33 54.19 54.72 53.53 51.94 53.43 49.08 53.89 46.25 54.89 43.57 56.40 41.14 58.35 39.05 60.67 37.37 63.28 36.19 66.06 35.53 68.92 35.43 71.75 35.89 74.43 36.89 76.86 38.40 78.95 40.35 80.63 42.67 81.81 45.28 82.47 48.06 82.57 50.90 Z",
  "M34.90 28.90 34.90 111.10 37.10 111.10 37.19 96.89 38.13 94.37 39.97 92.40 41.58 91.54 43.56 91.12 62.50 91.17 64.10 91.60 65.96 92.72 94.62 118.64 98.11 114.78 63.21 83.20 61.73 81.12 61.16 79.10 61.14 77.18 61.56 75.44 62.26 74.09 63.59 72.62 65.90 71.35 72.77 69.98 77.13 67.92 79.37 66.32 81.39 64.43 83.14 62.30 84.60 59.96 85.74 57.44 86.54 54.80 87.00 52.08 87.09 49.32 86.70 45.90 85.98 43.23 84.93 40.68 83.55 38.29 80.93 35.09 77.73 32.46 74.09 30.51 70.13 29.31 65.97 28.90 34.90 28.90 Z",
  "M85.87 51.06 85.30 54.60 84.07 57.89 82.22 60.87 79.83 63.44 76.98 65.49 73.78 66.94 70.37 67.74 66.86 67.86 63.40 67.30 60.11 66.07 57.13 64.22 54.56 61.83 52.51 58.98 51.06 55.78 50.26 52.37 50.14 48.86 50.70 45.40 51.93 42.11 53.78 39.13 56.17 36.56 59.02 34.51 62.22 33.06 65.63 32.26 69.14 32.14 72.60 32.70 75.89 33.93 78.87 35.78 81.44 38.17 83.49 41.02 84.94 44.22 85.74 47.63 85.87 51.06 Z",
  "M38.20 32.20 38.20 89.62 40.66 88.37 43.40 87.82 61.52 87.80 63.61 88.03 60.75 85.41 59.55 83.95 58.37 81.58 57.89 79.56 57.85 76.86 58.50 74.20 59.50 72.29 61.40 70.15 58.65 69.03 56.08 67.53 53.63 65.59 51.63 63.47 49.91 61.05 48.48 58.27 47.53 55.52 46.98 52.73 46.80 49.83 47.06 46.71 47.70 43.88 48.76 41.10 50.28 38.36 52.04 36.05 54.05 34.04 56.49 32.20 38.20 32.20 Z",
  "M41.50 35.50 41.50 84.75 44.00 84.50 56.05 84.50 54.84 81.25 54.50 77.84 55.02 74.19 56.16 71.45 51.82 68.40 48.07 64.24 45.35 59.35 43.82 53.96 43.51 49.17 44.15 44.40 45.70 39.86 48.25 35.50 41.50 35.50 Z",
];

/**
 * The Retraced emblem: a crest, a flame, and an R cut from ridges.
 *
 * Three layers, in the order the reference reads them:
 *
 * 1. an institutional crest, an open shield outline with a notch at the crown
 *    so the flame can rise through it
 * 2. a burgundy flame, one horn above the letter and one crescent behind it
 * 3. the R, drawn as concentric ridge contours rather than a solid letter
 *
 * Everything is geometry and every colour resolves through theme tokens, so the
 * mark is sharp at any density and repaints in all four modes. No raster layer,
 * no background panel: the shapes are the whole visual.
 */
export function RetracedEmblem({
  size = 32,
  className,
  ariaHidden = true,
}: {
  size?: number;
  className?: string;
  ariaHidden?: boolean;
}) {
  // Two emblems mount at once (header and footer). Duplicate gradient ids would
  // make the second instance inherit the first one's stops, so scope them.
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const crest = `crest-${uid}`;
  const flame = `flame-${uid}`;
  const ridge = `ridge-${uid}`;
  const clip = `shield-${uid}`;

  return (
    <svg
      viewBox="0 0 120 136"
      width={size}
      height={Math.round(size * (136 / 120))}
      className={cn("retraced-emblem", className)}
      role={ariaHidden ? "presentation" : "img"}
      aria-hidden={ariaHidden || undefined}
      aria-label={ariaHidden ? undefined : "Retraced"}
      focusable="false"
    >
      <defs>
        <linearGradient id={crest} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--logo-crest-a)" />
          <stop offset="100%" stopColor="var(--logo-crest-b)" />
        </linearGradient>
        <linearGradient id={flame} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="var(--logo-flame-a)" />
          <stop offset="100%" stopColor="var(--logo-flame-b)" />
        </linearGradient>
        <linearGradient id={ridge} x1="0.05" y1="0" x2="0.95" y2="1">
          <stop offset="0%" stopColor="var(--logo-ridge-a)" />
          <stop offset="45%" stopColor="var(--logo-ridge-b)" />
          <stop offset="100%" stopColor="var(--logo-ridge-c)" />
        </linearGradient>
        {/* Everything inside the crest is clipped to the shield, so the ridge
            field is trimmed by the outline instead of ending in mid air. */}
        <clipPath id={clip}>
          <path d="M46 13 L12 31 V73 C12 100 29 120 59 134 Q60 134 61 134 C91 120 108 100 108 73 V31 L74 13 Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clip})`}>
        {/* the ambient ridge field, ghosted behind the letter */}
        <g fill="none" stroke={`url(#${ridge})`} strokeWidth="1.6" opacity="0.26" strokeLinecap="round">
          <path d="M60 16 A62 62 0 0 1 100 100" />
          <path d="M60 24 A54 54 0 0 1 92 100" />
        </g>

        {/* the flame */}
        <g fill={`url(#${flame})`}>
          <path d="M60 0 C63 16 72 30 77 44 C83 60 80 74 68 80 C56 86 44 80 40 66 C36 50 42 30 52 14 C55 8 58 4 60 0 Z" />
          <path d="M48 72 C34 82 22 97 20 111 C18 124 27 133 42 135 C33 122 33 107 42 96 C49 87 50 79 48 72 Z" />
          <path d="M74 84 C79 94 80 105 76 116 C83 106 85 94 82 83 Z" />
        </g>

        {/* the ridge letterform */}
        <g transform="translate(54.5 76) scale(0.63) translate(-67.44 -79.78)">
          <path
            d={R_RIDGE_PATHS.join(" ")}
            fill="none"
            stroke={`url(#${ridge})`}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* the crest, drawn over the clip so its edges stay crisp */}
      <g fill="none" stroke={`url(#${crest})`} strokeWidth="6.4" strokeLinejoin="miter" strokeLinecap="square">
        <path d="M46 13 L12 31 V73 C12 100 29 120 59 133.5" />
        <path d="M74 13 L108 31 V73 C108 100 91 120 61 133.5" />
      </g>
    </svg>
  );
}

/**
 * The Retraced wordmark, one word and nothing else.
 *
 * "Re" is set in the architectural display face, tightened optically. The word
 * then hands over to "traced" in the calligraphic italic at a slightly larger
 * optical size, carrying a cyan gradient. Both halves share a baseline, so the
 * transition reads as a single gesture rather than two treatments.
 */
export function RetracedWordmark({
  size = 17,
  className,
  tint = true,
}: {
  size?: number;
  className?: string;
  tint?: boolean;
}) {
  return (
    <span className={cn("retraced-wordmark", className)} style={{ fontSize: `${size}px` }}>
      <span className="retraced-wordmark-arch">Re</span>
      <span className={cn("retraced-wordmark-script", tint && "retraced-wordmark-tint")}>
        traced
      </span>
    </span>
  );
}

/**
 * The full lockup: emblem plus wordmark. This is the only piece the navbar and
 * the footer need, and it deliberately carries no subtext.
 */
export function RetracedLogo({
  size = 30,
  wordSize,
  className,
}: {
  size?: number;
  wordSize?: number;
  className?: string;
}) {
  return (
    <span className={cn("retraced-lockup", className)}>
      <RetracedEmblem size={size} />
      <RetracedWordmark size={wordSize ?? Math.round(size * 0.6)} />
    </span>
  );
}
