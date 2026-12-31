"use client";

import * as React from "react";
import { HAND_OUTLINE } from "@/components/studio/hand-geometry";
import type { RevealPhase } from "@/components/studio/hand-reveal";

type HandSide = "left" | "right";
const FINGER_X = [108, 143, 200, 263, 320] as const;
const FINGER_Y = [255, 153, 132, 151, 192] as const;

/** Theme-aware hand and sapphire platen illustration for the optical workbench. */
export function RealisticOpticalHand({
  side = "right",
  phase = "empty",
  finger = 2,
  className,
  x,
  y,
}: {
  side?: HandSide;
  phase?: RevealPhase;
  finger?: number;
  className?: string;
  x?: number;
  y?: number;
}) {
  const target = Math.max(0, Math.min(4, finger % 5));
  const rawX = FINGER_X[target] ?? 200;
  const cx = side === "left" ? 400 - rawX : rawX;
  const cy = FINGER_Y[target] ?? 132;
  const previous = React.useRef({ phase, side, finger });
  const [ghost, setGhost] = React.useState(false);
  React.useEffect(() => {
    const changed = previous.current.side !== side || previous.current.finger !== finger;
    const cleared = previous.current.phase !== "empty" && phase === "empty";
    previous.current = { phase, side, finger };
    if (!changed && !cleared) return;
    setGhost(true);
    const timer = window.setTimeout(() => setGhost(false), 1200);
    return () => window.clearTimeout(timer);
  }, [phase, side, finger]);
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const skin = `hand-skin-${uid}`;
  const shadow = `hand-shadow-${uid}`;
  const glass = `hand-glass-${uid}`;
  const cast = `hand-cast-${uid}`;
  return (
    <svg x={x} y={y} width={x === undefined ? undefined : 400} height={y === undefined ? undefined : 580} viewBox="0 0 400 580" className={className} role="img" aria-label={`${side === "left" ? "Left" : "Right"} anatomical hand above a sapphire optical sensor, ${phase === "scanning" ? "finger contact scan active" : phase === "settled" ? "capture complete" : "awaiting finger contact"}`}>
      <defs>
        <linearGradient id={skin} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--hand-highlight)" />
          <stop offset="0.42" stopColor="var(--hand-mid)" />
          <stop offset="1" stopColor="var(--hand-shadow)" />
        </linearGradient>
        <linearGradient id={shadow} x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="var(--hand-shadow)" stopOpacity="0.04" />
          <stop offset="0.5" stopColor="var(--hand-shadow)" stopOpacity="0.34" />
          <stop offset="1" stopColor="var(--hand-shadow)" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={glass} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--glass-edge)" stopOpacity="0.92" />
          <stop offset="0.45" stopColor="var(--glass)" stopOpacity="0.95" />
          <stop offset="1" stopColor="var(--scan)" stopOpacity="0.14" />
        </linearGradient>
        <radialGradient id={cast}>
          <stop stopColor="var(--scan)" stopOpacity="0.38" />
          <stop offset="0.55" stopColor="var(--scan)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--scan)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy + 17} rx="43" ry="12" fill={`url(#${cast})`} className={phase === "scanning" ? "hand-cast-shadow hand-contact-active" : "hand-cast-shadow"} />
      <g className={`hand-sculpt hand-sculpt-${side} ${phase === "scanning" ? "hand-sculpt-press" : ""}`} transform={side === "left" ? "translate(400 0) scale(-1 1)" : undefined}>
        <path d={HAND_OUTLINE} fill={`url(#${skin})`} stroke="var(--hand-rim)" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M118 355 C138 328 163 316 194 318 C222 320 250 335 270 360 C247 352 225 352 204 365 C177 381 143 380 118 355Z" fill={`url(#${shadow})`} />
        <path d="M144 359 C162 348 179 345 196 348 M205 348 C226 343 245 351 261 365 M150 389 C174 400 201 401 225 393" fill="none" stroke="var(--hand-crease)" strokeWidth="1.3" strokeLinecap="round" opacity="0.78" />
        <path d="M177 147 C188 151 208 151 220 146 M178 157 C190 161 207 161 220 157 M242 166 C254 170 269 170 282 166 M243 177 C256 181 270 181 284 177 M111 171 C124 176 140 176 153 171 M111 182 C124 186 139 186 152 182 M300 213 C312 217 326 217 337 213 M299 223 C311 227 325 227 337 223" fill="none" stroke="var(--hand-crease)" strokeWidth="1.15" strokeLinecap="round" opacity="0.8" />
        <path d="M126 264 C144 282 155 305 160 330 M274 270 C262 293 258 317 263 341 M185 187 C190 213 190 240 187 267 M225 188 C222 215 223 240 228 267" fill="none" stroke="var(--hand-contour)" strokeWidth="1.2" strokeLinecap="round" opacity="0.52" />
        <path d="M160 304 C180 295 217 295 242 307 M143 330 C170 319 215 322 254 339" fill="none" stroke="var(--hand-highlight)" strokeWidth="1" strokeLinecap="round" opacity="0.55" />
      </g>
      <g className="sapphire-platen" transform={`translate(${cx - 41} ${cy - 7})`}>
        <rect x="0" y="0" width="82" height="46" rx="7" fill={`url(#${glass})`} stroke="var(--glass-edge)" strokeWidth="1" />
        <rect x="2" y="2" width="78" height="42" rx="5" fill="none" stroke="var(--hand-highlight)" strokeOpacity="0.56" strokeWidth="0.7" />
        <path d="M6 5H31 M51 5H76" stroke="var(--hand-highlight)" strokeOpacity="0.7" strokeWidth="0.65" />
        <path d="M8 39H74" stroke="var(--hand-shadow)" strokeOpacity="0.55" strokeWidth="0.8" />
        {Array.from({ length: 9 }, (_, index) => <g key={index} opacity="0.58"><path d={`M${10 + index * 8} 1v${index % 2 ? 3 : 5}`} stroke="var(--ink-faint)" strokeWidth="0.6" /><path d={`M${10 + index * 8} 41v${index % 2 ? -3 : -5}`} stroke="var(--ink-faint)" strokeWidth="0.6" /></g>)}
        <ellipse cx="41" cy="23" rx="34" ry="17" fill={`url(#${cast})`} className={phase === "scanning" ? "ftir-contact ftir-contact-active" : "ftir-contact"} />
        {ghost ? <ellipse cx="41" cy="23" rx="28" ry="12" fill="var(--gold)" opacity="0.16" className="glass-latent" /> : null}
        <path d="M2 23H80" className="prism-laser" />
        <g className={phase === "settled" ? "centroid-lock centroid-locked" : "centroid-lock"} stroke="var(--scan)" strokeWidth="0.7" fill="none"><path d="M34 23h6m2 0h6M41 16v6m0 2v6" /></g>
      </g>
    </svg>
  );
}
