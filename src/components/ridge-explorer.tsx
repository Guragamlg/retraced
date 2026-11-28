"use client";

import * as React from "react";
import { Crosshair, Move3d, ScanLine, Waves } from "lucide-react";
import { getFingerprint, PRINT_HEIGHT, PRINT_WIDTH, type Minutia } from "@/lib/fingerprint";
import { useCopy } from "@/components/theme/language-provider";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const KIND_LABEL = {
  ending: "ridge ending",
  bifurcation: "bifurcation",
} as const;

/**
 * Interactive ridge telemetry.
 *
 * The print is the same procedural geometry the hero uses, redrawn here as an
 * instrument rather than a sculpture: hover or focus a minutia to raise its
 * ridge, scrub the CLAHE beam by hand, and read the quality vector that the
 * beam produces at its current position.
 *
 * Everything is deterministic. No randomness, no server call, no image.
 */
export function RidgeExplorer({ className }: { className?: string }) {
  const { simple } = useCopy();
  const geometry = React.useMemo(() => getFingerprint(), []);

  const [beam, setBeam] = React.useState(62);
  const [contrast, setContrast] = React.useState(58);
  const [active, setActive] = React.useState<number | null>(null);

  // The minutia under the beam is the one the readout describes. Hovering
  // overrides it, so the card always has a subject.
  const beamMinutia = React.useMemo(() => {
    const y = (beam / 100) * PRINT_HEIGHT;
    let closest = 0;
    let best = Number.POSITIVE_INFINITY;
    geometry.minutiae.forEach((point, index) => {
      const distance = Math.abs(point.y - y);
      if (distance < best) {
        best = distance;
        closest = index;
      }
    });
    return closest;
  }, [beam, geometry.minutiae]);

  const selectedIndex = active ?? beamMinutia;
  const selected = geometry.minutiae[selectedIndex] ?? geometry.minutiae[0];

  // Quality vector: derived from the beam position and the scrub, so dragging
  // either slider moves real numbers rather than decorative ones.
  const vector = React.useMemo(() => {
    const gain = 1 + (contrast / 100) * 1.9;
    const localInk = geometry.ridges
      .map((ridge) => ridge.ink)
      .reduce((sum, ink, index) => (index < beam / 6 ? sum + ink : sum), 0);
    const coverage = Math.min(99, Math.round((localInk / 12) * 100));
    // Mean point spacing stands in for feature density: a tighter print packs
    // more ridge vertices into the same area.
    const spacing = geometry.stats.totalPoints / Math.max(1, geometry.stats.ridgeCount);
    return {
      contrast: gain,
      coverage,
      ridgeCount: geometry.ridges.length,
      spacing,
      quality: Math.min(99, Math.round(coverage * 0.6 + (contrast / 100) * 38)),
    };
  }, [beam, contrast, geometry]);

  function handleKey(event: React.KeyboardEvent, index: number) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setActive((current) => (current === index ? null : index));
    }
  }

  return (
    <div className={cn("card-surface top-light overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <ScanLine className="h-3.5 w-3.5 text-scan" aria-hidden="true" />
          <p className="mono-label">live ridge telemetry</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge tone="scan">
            <Crosshair className="h-2.5 w-2.5" />
            {geometry.minutiae.length} minutiae
          </Badge>
          <Badge tone="neutral">{geometry.ridges.length} ridges</Badge>
        </div>
      </div>

      <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_15rem]">
        {/* Print and beam */}
        <div className="relative border-b border-line md:border-b-0 md:border-r">
          <svg
            viewBox={`-30 -24 ${PRINT_WIDTH + 60} ${PRINT_HEIGHT + 48}`}
            className="block h-auto w-full"
            role="group"
            aria-label="Interactive fingerprint ridge map with selectable minutiae"
          >
            <defs>
              <linearGradient id="explorer-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--scan)" stopOpacity="0" />
                <stop offset="100%" stopColor="var(--scan)" stopOpacity="0.55" />
              </linearGradient>
              <clipPath id="explorer-tip">
                <path d={geometry.outline} />
              </clipPath>
            </defs>

            <path
              d={geometry.outline}
              fill="none"
              stroke="var(--line-strong)"
              strokeWidth="1"
              strokeDasharray="3 6"
              opacity="0.6"
            />

            <g clipPath="url(#explorer-tip)">
              {/* Base ridges, opacity driven by the contrast scrub */}
              <g
                fill="none"
                stroke="var(--ink-muted)"
                strokeLinecap="round"
                strokeWidth="1.15"
                style={{ opacity: 0.16 + (contrast / 100) * 0.42 }}
              >
                {geometry.ridges.map((ridge, index) => (
                  <path key={`base-${index}`} d={ridge.d} />
                ))}
              </g>

              {/* Enhanced ridges above the beam */}
              <g
                fill="none"
                stroke="var(--scan)"
                strokeLinecap="round"
                strokeWidth="1.35"
                style={{
                  opacity: 0.18 + (contrast / 100) * 0.6,
                  clipPath: `inset(0 0 ${100 - beam}% 0)`,
                }}
              >
                {geometry.ridges.map((ridge, index) =>
                  ridge.ink > 0.3 ? (
                    <path key={`enh-${index}`} d={ridge.d} strokeOpacity={0.25 + ridge.ink * 0.65} />
                  ) : null,
                )}
              </g>
            </g>

            {/* Beam */}
            <g style={{ transform: `translateY(${(beam / 100) * PRINT_HEIGHT}px)` }}>
              <rect x="-30" y="-14" width={PRINT_WIDTH + 60} height="18" fill="url(#explorer-beam)" />
              <rect x="-30" y="0" width={PRINT_WIDTH + 60} height="1.4" fill="var(--scan)" />
              <circle cx="-30" cy="0" r="2.4" fill="var(--scan)" />
              <circle cx={PRINT_WIDTH + 30} cy="0" r="2.4" fill="var(--scan)" />
            </g>

            {/* Minutiae, individually focusable */}
            {geometry.minutiae.map((point, index) => {
              const isActive = index === selectedIndex;
              return (
                <g
                  key={`node-${index}`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isActive}
                  aria-label={`${KIND_LABEL[point.kind]} at ridge ${point.ridgeIndex + 1}`}
                  onMouseEnter={() => setActive(index)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive((current) => (current === index ? null : index))}
                  onKeyDown={(event) => handleKey(event, index)}
                  className="cursor-pointer outline-none"
                >
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isActive ? 13 : 17}
                    fill="transparent"
                  />
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isActive ? 9.5 : 6.5}
                    fill="none"
                    stroke={point.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                    strokeWidth={isActive ? 1.6 : 0.9}
                    opacity={isActive ? 1 : 0.55}
                    className="transition-[r,opacity] duration-200"
                  />
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isActive ? 2.8 : 2}
                    fill={point.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                  />
                </g>
              );
            })}
          </svg>

          <p className="absolute bottom-2 left-3 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
            {simple ? "hover a dot to inspect it" : "hover or tab a minutia node"}
          </p>
        </div>

        {/* Readout */}
        <div className="flex flex-col gap-3 p-3.5">
          <div className="rounded-lg border border-line bg-canvas-deep/50 p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              focused minutia
            </p>
            <p className="mt-1 font-display text-[13px] font-medium text-ink">
              {KIND_LABEL[selected.kind]}
            </p>
            <dl className="mt-1.5 space-y-0.5 font-mono text-[10px] tabular text-ink-muted">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-faint">theta</dt>
                <dd>{Math.round((selected.angle * 180) / Math.PI)} deg</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-faint">x, y</dt>
                <dd>
                  {selected.x.toFixed(0)}, {selected.y.toFixed(0)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-faint">ridge</dt>
                <dd>{selected.ridgeIndex + 1}</dd>
              </div>
            </dl>
          </div>

          <label className="block">
            <span className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
              <span className="inline-flex items-center gap-1">
                <Waves className="h-2.5 w-2.5 text-scan" aria-hidden="true" />
                clahe gain
              </span>
              <span className="tabular text-ink">{vector.contrast.toFixed(2)}x</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={contrast}
              onChange={(event) => setContrast(Number(event.target.value))}
              aria-label="CLAHE contrast gain"
              className="mt-1.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-line accent-scan"
              style={{
                background: `linear-gradient(to right, var(--scan) ${contrast}%, var(--line) ${contrast}%)`,
              }}
            />
          </label>

          <label className="block">
            <span className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
              <span className="inline-flex items-center gap-1">
                <Move3d className="h-2.5 w-2.5 text-seal" aria-hidden="true" />
                scan beam
              </span>
              <span className="tabular text-ink">{beam}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={beam}
              onChange={(event) => setBeam(Number(event.target.value))}
              aria-label="Scan beam position"
              className="mt-1.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-line accent-seal"
              style={{
                background: `linear-gradient(to right, var(--seal) ${beam}%, var(--line) ${beam}%)`,
              }}
            />
          </label>

          <div className="mt-auto grid grid-cols-2 gap-1.5">
            <Mini label="quality" value={`${vector.quality}`} />
            <Mini label="coverage" value={`${vector.coverage}%`} />
            <Mini label="spacing" value={`${vector.spacing.toFixed(1)}`} />
            <Mini label="ridges" value={`${vector.ridgeCount}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-canvas-deep/40 px-2 py-1">
      <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">{label}</p>
      <p className="font-mono text-[11px] tabular text-ink">{value}</p>
    </div>
  );
}

export type { Minutia };
