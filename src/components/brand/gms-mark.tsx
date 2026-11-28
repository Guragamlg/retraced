"use client";

import * as React from "react";
import Image from "next/image";
import { RetracedWordmark } from "@/components/brand/wordmark";
import { cn } from "@/lib/utils";

/**
 * GEMS Millennium School crest.
 *
 * The uploaded PNG lives at /public/gms-logo.png. A hand drawn SVG shield
 * stands in if the file is missing, so the lockup can never break.
 */
export function GmsMark({
  size = 34,
  className,
  priority = false,
}: {
  size?: number;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[7px] border border-line bg-canvas-deep/60",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {failed ? (
        <ShieldFallback size={size} />
      ) : (
        <Image
          src="/gms-logo.png"
          alt="GEMS Millennium School, Sharjah"
          width={size}
          height={Math.round(size * 1.57)}
          className="h-[86%] w-auto object-contain mix-blend-multiply dark:mix-blend-normal"
          style={{ mixBlendMode: "normal" }}
          priority={priority}
          onError={() => setFailed(true)}
          unoptimized
        />
      )}
    </span>
  );
}

export function ShieldFallback({ size = 34 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 40 40"
      width={size * 0.72}
      height={size * 0.72}
      role="img"
      aria-label="GEMS Millennium School crest"
    >
      <path
        d="M20 3 L34 7.5 V19c0 8.2-5.7 14.6-14 18-8.3-3.4-14-9.8-14-18V7.5Z"
        fill="none"
        stroke="var(--scan)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M20 11.5c2.7 3.4 4 6.3 4 8.6 0 2.5-1.8 4.3-4 4.3s-4-1.8-4-4.3c0-2.3 1.3-5.2 4-8.6Z"
        fill="var(--seal)"
        opacity="0.85"
      />
      <path d="M20 24.4v5.2" stroke="var(--scan)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Full institutional lockup used in the navbar.
 *
 * Order is deliberate: the school crest, then the bespoke Retraced wordmark,
 * then the lab in mono. The crest carries the institution and the wordmark
 * carries the product, so neither is mistaken for the other.
 */
export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <GmsMark size={compact ? 30 : 34} priority />
      <span
        className="hidden h-7 w-px bg-line sm:block"
        aria-hidden="true"
      />
      <span className="flex flex-col leading-none">
        <span className="flex items-baseline gap-2">
          <RetracedWordmark size={compact ? 15 : 16.5} />
          <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint sm:inline">
            Edge Bio
          </span>
        </span>
        {!compact ? (
          <span className="mt-1.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-ink-faint">
            Millennium School, Sharjah
          </span>
        ) : null}
      </span>
    </span>
  );
}

/**
 * Etched provenance seal for the receipt. Rendered as a low opacity,
 * single-colour mark so it reads as engraving rather than a pasted logo.
 */
export function ProvenanceSeal({ className, size = 74 }: { className?: string; size?: number }) {
  return (
    <div
      className={cn("relative flex items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full text-seal opacity-[0.16]">
        <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="0.4" strokeDasharray="1 4" />
        <path id="seal-arc-top" d="M50 8 A42 42 0 0 1 92 50" fill="none" />
        <path id="seal-arc-bottom" d="M8 50 A42 42 0 0 1 50 92" fill="none" />
        <text fill="currentColor" fontSize="6.4" fontFamily="var(--font-mono)" letterSpacing="1.6">
          <textPath href="#seal-arc-top" startOffset="6%">
            VERIFIED EDGE BIOMETRICS
          </textPath>
        </text>
        <text fill="currentColor" fontSize="6.4" fontFamily="var(--font-mono)" letterSpacing="1.6">
          <textPath href="#seal-arc-bottom" startOffset="4%">
            GEMS MILLENNIUM SHARJAH
          </textPath>
        </text>
      </svg>
      <div className="relative flex flex-col items-center">
        <GmsMark size={30} className="border-0 bg-transparent opacity-70" />
      </div>
    </div>
  );
}
