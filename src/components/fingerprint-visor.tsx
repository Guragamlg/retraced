"use client";

import * as React from "react";
import { motion, useReducedMotion, type MotionValue } from "framer-motion";
import { cn } from "@/lib/utils";
import { getFingerprint, PRINT_HEIGHT, PRINT_WIDTH, type Minutia } from "@/lib/fingerprint";

type Props = {
  /** 0..1 raw to enhanced, drives the optical sweep. */
  sweepProgress: MotionValue<number>;
  /** 0..1 raises the minutiae constellation. */
  constellationProgress: MotionValue<number>;
  /** 0..1 seals the print. */
  sealProgress: MotionValue<number>;
  /** 0..1 gentle camera drift across the four beats. */
  driftProgress?: MotionValue<number>;
  /** Renders the callout labels when true. */
  showCallouts?: boolean;
  className?: string;
  compact?: boolean;
};

const CALLOUTS: Array<{ index: number; to: [number, number]; label: string; side: "left" | "right" }> = [
  { index: 0, to: [0, 0], label: "bifurcation", side: "right" },
  { index: 1, to: [0, 0], label: "ending", side: "left" },
  { index: 2, to: [0, 0], label: "ending", side: "right" },
  { index: 3, to: [0, 0], label: "bifurcation", side: "left" },
];

function calloutPath(minutia: Minutia, side: "left" | "right") {
  const anchorX = side === "left" ? 26 : PRINT_WIDTH - 26;
  const kneeX = minutia.x + (side === "left" ? -46 : 46);
  const kneeY = minutia.y - 34;
  const endX = anchorX;
  const endY = minutia.y - 62;
  return {
    d: `M${minutia.x.toFixed(1)} ${minutia.y.toFixed(1)} L${kneeX.toFixed(1)} ${kneeY.toFixed(1)} L${endX} ${endY.toFixed(1)}`,
    labelX: anchorX,
    labelY: endY - 8,
  };
}

export function FingerprintVisor({
  sweepProgress,
  constellationProgress,
  sealProgress,
  driftProgress,
  showCallouts = true,
  className,
  compact = false,
}: Props) {
  const reduce = useReducedMotion();
  const geometry = React.useMemo(() => getFingerprint(), []);

  // MotionValues only emit on change, so seed from get() or a constant value
  // would never be read. The mobile composition passes constants on purpose.
  const [sweep, setSweep] = React.useState(() =>
    reduce ? 100 : Math.round(sweepProgress.get() * 100),
  );
  const [constellation, setConstellation] = React.useState(() =>
    reduce ? 1 : constellationProgress.get(),
  );
  const [seal, setSeal] = React.useState(() => (reduce ? 1 : sealProgress.get()));
  const [hot, setHot] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (reduce) {
      setSweep(100);
      setConstellation(1);
      setSeal(1);
      return;
    }
    setSweep(Math.round(sweepProgress.get() * 100));
    setConstellation(constellationProgress.get());
    setSeal(sealProgress.get());
    const unsubscribeSweep = sweepProgress.on("change", (value) => setSweep(value * 100));
    const unsubscribeConstellation = constellationProgress.on("change", setConstellation);
    const unsubscribeSeal = sealProgress.on("change", setSeal);
    return () => {
      unsubscribeSweep();
      unsubscribeConstellation();
      unsubscribeSeal();
    };
  }, [reduce, sweepProgress, constellationProgress, sealProgress]);

  const maskStyle = { "--sweep": `${Math.min(100, Math.max(0, sweep))}%` } as React.CSSProperties;

  const ridgeBase = 0.24 + (sweep / 100) * 0.34;

  // Three visors can mount at once (desktop hero, mobile hero, section). Scoping
  // the paint ids keeps a later instance from inheriting the first one's clip
  // and gradients, which silently broke the sweep mask on mobile.
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const scanId = `visor-scan-${uid}`;
  const sealId = `visor-seal-${uid}`;
  const tipId = `visor-tip-${uid}`;
  const glowId = `visor-glow-${uid}`;


  // Hovering a minutia lights its own ridge plus the two it sits between: a
  // ridge ending only means something next to the furrow it terminates against.
  // It is a memo because the minutiae and ridge arrays are stable, so hovering
  // re-renders the print but never rebuilds the set.
  const litRidges = React.useMemo(() => {
    if (hot === null) return null;
    const point = geometry.minutiae[hot];
    if (!point) return null;
    const lit = new Set<number>();
    for (let offset = -1; offset <= 1; offset += 1) {
      const index = point.ridgeIndex + offset;
      if (index >= 0 && index < geometry.ridges.length) lit.add(index);
    }
    return lit;
  }, [hot, geometry.minutiae, geometry.ridges]);
  const ridgeEnhanced = Math.min(1, sweep / 55);
  const showEnhanced = sweep > 4;

  return (
    <div className={cn("fingerprint-visor relative select-none", className)}>
      <svg
        viewBox={`-70 -46 ${PRINT_WIDTH + 140} ${PRINT_HEIGHT + 92}`}
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Procedural fingerprint ridge map of a loop pattern, shown with an optical capture frame"
      >
        <defs>
          <linearGradient id={scanId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--scan)" stopOpacity="0" />
            <stop offset="72%" stopColor="var(--scan)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--scan)" stopOpacity="1" />
          </linearGradient>
          <radialGradient id={sealId} cx="50%" cy="42%" r="58%">
            <stop offset="60%" stopColor="var(--scan)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--scan)" stopOpacity="0.16" />
          </radialGradient>
          <clipPath id={tipId}>
            <path d={geometry.outline} />
          </clipPath>
          <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Precision optical viewfinder */}
        <g
          className="opacity-70"
          stroke="var(--line-strong)"
          strokeWidth="1"
          fill="none"
        >
          <path d="M-42 34 L-42 -14 L10 -14" />
          <path d={`M${PRINT_WIDTH - 10} -14 L${PRINT_WIDTH + 42} -14 L${PRINT_WIDTH + 42} 34`} />
          <path d={`M-42 ${PRINT_HEIGHT - 34} L-42 ${PRINT_HEIGHT + 16} L10 ${PRINT_HEIGHT + 16}`} />
          <path
            d={`M${PRINT_WIDTH - 10} ${PRINT_HEIGHT + 16} L${PRINT_WIDTH + 42} ${PRINT_HEIGHT + 16} L${PRINT_WIDTH + 42} ${PRINT_HEIGHT - 34}`}
          />
        </g>
        <g stroke="var(--scan)" strokeWidth="0.6" strokeOpacity="0.5">
          <path d="M-42 0 L-54 0" />
          <path d={`M${PRINT_WIDTH + 42} 0 L${PRINT_WIDTH + 54} 0`} />
          <path d={`M${PRINT_WIDTH / 2} ${PRINT_HEIGHT + 16} L${PRINT_WIDTH / 2} ${PRINT_HEIGHT + 28}`} />
        </g>

        {/* Faint capture reference */}
        <path
          d={geometry.outline}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1"
          strokeDasharray="3 7"
          opacity={0.45}
        />

        <g clipPath={`url(#${tipId})`}>
          {/* Worn base layer */}
          <g
            className={cn("ridge-hover", litRidges && "has-focus")}
            fill="none"
            stroke="var(--ink-muted)"
            strokeWidth={compact ? 1.1 : 1.25}
            strokeOpacity={ridgeBase}
            strokeLinecap="round"
          >
            {geometry.ridges.map((ridge, index) => (
              <path
                key={`base-${index}`}
                d={ridge.d}
                className={cn("ridge-line", litRidges?.has(index) && "is-lit")}
              />
            ))}
          </g>

          {/* Enhanced layer, revealed behind the sweep beam */}
          {showEnhanced ? (
            <g
              className={reduce ? undefined : "transition-opacity duration-500"}
              style={{ opacity: ridgeEnhanced }}
            >
              <g
                fill="none"
                stroke="var(--scan)"
                strokeWidth={compact ? 1.2 : 1.45}
                strokeLinecap="round"
                className="mask-sweep"
                style={maskStyle}
              >
                {geometry.ridges.map((ridge, index) =>
                  ridge.ink > 0.34 ? (
                    <path
                      key={`enh-${index}`}
                      d={ridge.d}
                      strokeOpacity={0.2 + ridge.ink * 0.72}
                    />
                  ) : null,
                )}
              </g>
            </g>
          ) : null}
        </g>

        {/* Optical sweep beam */}
        {!reduce ? (
          <g
            className="pointer-events-none"
            style={{ transform: `translateY(${(sweep / 100) * PRINT_HEIGHT}px)` }}
            opacity={sweep > 1 && sweep < 99 ? 1 : 0}
          >
            <rect
              x={-52}
              y={-16}
              width={PRINT_WIDTH + 104}
              height={26}
              fill={`url(#${scanId})`}
              opacity={0.24}
            />
            <rect x={-52} y={-1} width={PRINT_WIDTH + 104} height={1.2} fill="var(--scan)" />
            <circle cx={-52} cy={0} r={2} fill="var(--scan)" />
            <circle cx={PRINT_WIDTH + 52} cy={0} r={2} fill="var(--scan)" />
          </g>
        ) : null}

        {/* Minutiae constellation */}
        <g opacity={constellation} filter={seal > 0.1 ? `url(#${glowId})` : undefined}>
          {geometry.minutiae.map((minutia, index) => {
            const delay = index * 0.08;
            const local = Math.min(1, Math.max(0, (constellation - delay) / 0.4));
            return (
              <g
                key={`minutia-${index}`}
                className="minutia-node cursor-pointer outline-none"
                data-hot={hot === index ? "true" : "false"}
                style={{ pointerEvents: "auto" }}
                tabIndex={0}
                role="button"
                aria-label={`${minutia.kind} at ${minutia.x.toFixed(0)}, ${minutia.y.toFixed(0)} pixels, angle ${Math.round((minutia.angle * 180) / Math.PI)} degrees`}
                onMouseEnter={() => setHot(index)}
                onMouseLeave={() => setHot(null)}
                onFocus={() => setHot(index)}
                onBlur={() => setHot(null)}
              >
                <circle cx={minutia.x} cy={minutia.y} r={16} fill="transparent" />
                {hot === index ? (
                  <circle
                    className="minutia-halo"
                    cx={minutia.x}
                    cy={minutia.y}
                    r={7}
                    fill="none"
                    stroke={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                    strokeWidth="1"
                    opacity="0.6"
                  />
                ) : null}
                <circle
                  cx={minutia.x}
                  cy={minutia.y}
                  r={5 + (1 - local) * 8}
                  fill="none"
                  stroke="var(--scan)"
                  strokeWidth="0.9"
                  opacity={local * 0.8}
                />
                <circle
                  cx={minutia.x}
                  cy={minutia.y}
                  r={1.9}
                  fill={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                  opacity={local}
                />
                {hot === index ? (
                  <g pointerEvents="none">
                    <rect
                      x={minutia.x + 22}
                      y={minutia.y - 34}
                      width="146"
                      height="30"
                      rx="5"
                      fill="var(--surface-raised)"
                      stroke="var(--line-strong)"
                      strokeWidth="0.8"
                    />
                    <text
                      x={minutia.x + 30}
                      y={minutia.y - 22}
                      fontSize="8.5"
                      fontFamily="var(--font-mono)"
                      fill="var(--ink-faint)"
                      letterSpacing="0.6"
                    >
                      {minutia.kind.toUpperCase()}
                    </text>
                    <text
                      x={minutia.x + 30}
                      y={minutia.y - 11}
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                      fill="var(--ink)"
                    >
                      {`x ${minutia.x.toFixed(0)} y ${minutia.y.toFixed(0)} t ${Math.round((minutia.angle * 180) / Math.PI)}deg`}
                    </text>
                  </g>
                ) : null}
                {showCallouts && CALLOUTS[index] ? (
                  (() => {
                    const config = CALLOUTS[index];
                    const callout = calloutPath(minutia, config.side);
                    return (
                      <g opacity={local * 0.9}>
                        <path
                          d={callout.d}
                          fill="none"
                          stroke={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                          strokeWidth="0.8"
                          strokeDasharray="42"
                          strokeDashoffset={local < 1 ? 42 * (1 - local) : 0}
                          opacity={0.75}
                        />
                        <text
                          x={callout.labelX}
                          y={callout.labelY}
                          fill="var(--ink-faint)"
                          fontSize="9.5"
                          fontFamily="var(--font-mono)"
                          letterSpacing="0.08em"
                          textAnchor={config.side === "left" ? "start" : "end"}
                          opacity={local}
                        >
                          {config.label}
                        </text>
                      </g>
                    );
                  })()
                ) : null}
              </g>
            );
          })}
        </g>

        {/* Verified seal */}
        <g opacity={seal}>
          <circle
            cx={PRINT_WIDTH / 2}
            cy={PRINT_HEIGHT / 2}
            r={244}
            fill={`url(#${sealId})`}
            opacity={0.5}
          />
          <circle
            cx={PRINT_WIDTH / 2}
            cy={PRINT_HEIGHT / 2}
            r={238}
            fill="none"
            stroke="var(--scan)"
            strokeWidth="1"
            strokeOpacity="0.4"
            strokeDasharray="2 10"
          />
        </g>
      </svg>

      {/* Live telemetry chips anchored to the art */}
      <div className="pointer-events-none absolute -left-2 top-6 hidden flex-col gap-1.5 sm:flex">
        <TelemetryChip label="MobileNetV2" value="9.33 MB" note="~8.1 ms" active={sweep > 20} />
        <TelemetryChip label="ResNet50" value="23.94 MB" note="~34.2 ms" active={sweep > 55} />
      </div>
      <div className="pointer-events-none absolute -right-2 bottom-8 hidden flex-col items-end gap-1.5 sm:flex">
        <TelemetryChip
          label="CLAHE"
          value={sweep > 10 ? "8 x 8 tiles" : "idle"}
          note="clip 2.0"
          active={sweep > 10}
          align="right"
        />
        <TelemetryChip
          label="Minutiae"
          value={`${geometry.minutiae.length} locks`}
          note="ridge map"
          active={constellation > 0.5}
          align="right"
        />
      </div>
    </div>
  );
}

function TelemetryChip({
  label,
  value,
  note,
  active,
  align = "left",
}: {
  label: string;
  value: string;
  note: string;
  active: boolean;
  align?: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "rounded-md border px-2 py-1 backdrop-blur-sm transition-all duration-500",
        active
          ? "border-scan/40 bg-surface/80 text-ink"
          : "border-line/60 bg-surface/40 text-ink-faint",
        align === "right" && "text-right",
      )}
    >
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] opacity-70">{label}</p>
      <p className="font-mono text-[11px] tabular leading-tight">{value}</p>
      <p className="font-mono text-[9px] tabular leading-tight opacity-60">{note}</p>
    </div>
  );
}
