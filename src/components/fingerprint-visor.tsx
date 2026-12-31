"use client";

import * as React from "react";
import { useReducedMotion, type MotionValue } from "framer-motion";
import { cn } from "@/lib/utils";
import { getFingerprint, PRINT_HEIGHT, PRINT_WIDTH, ridgeBuckets, type Minutia } from "@/lib/fingerprint";

type Props = {
  /** 0..1 raw to enhanced, drives the optical sweep. */
  sweepProgress: MotionValue<number>;
  /** 0..1 raises the minutiae constellation. */
  constellationProgress: MotionValue<number>;
  /** 0..1 seals the print. */
  sealProgress: MotionValue<number>;
  /** Renders the callout labels when true. */
  showCallouts?: boolean;
  /**
   * Enables the per minutia hover readout. It is the only interaction on this
   * component that re-renders React, so the landing hero leaves it off and the
   * guide surface turns it on.
   */
  interactive?: boolean;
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

/**
 * The print itself.
 *
 * Progress arrives as MotionValues, and every frame is written straight to CSS
 * custom properties on the SVG root. React never renders on a scroll tick: the
 * sweep, the constellation and the seal are all paint-level state, so a phone
 * runs the same choreography as a laptop instead of dropping the story down to
 * a static image.
 */
export function FingerprintVisor({
  sweepProgress,
  constellationProgress,
  sealProgress,
  showCallouts = true,
  interactive = false,
  className,
  compact = false,
}: Props) {
  const reduce = useReducedMotion();
  const geometry = React.useMemo(() => getFingerprint(), []);
  const buckets = React.useMemo(() => ridgeBuckets(geometry), [geometry]);
  const rootRef = React.useRef<SVGSVGElement>(null);
  const [hot, setHot] = React.useState<number | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const write = (name: string, value: number) => {
      root.style.setProperty(name, value.toFixed(4));
    };

    if (reduce) {
      write("--sweep", 1);
      write("--constellation", 1);
      write("--seal", 1);
      return;
    }

    write("--sweep", sweepProgress.get());
    write("--constellation", constellationProgress.get());
    write("--seal", sealProgress.get());

    const stopSweep = sweepProgress.on("change", (value) => write("--sweep", value));
    const stopConstellation = constellationProgress.on("change", (value) =>
      write("--constellation", value),
    );
    const stopSeal = sealProgress.on("change", (value) => write("--seal", value));

    return () => {
      stopSweep();
      stopConstellation();
      stopSeal();
    };
  }, [reduce, sweepProgress, constellationProgress, sealProgress]);

  // Hovering a minutia lights its own ridge plus the two it sits between: a ridge
  // ending only means something next to the furrow it terminates against.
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

  const baseLayer = React.useMemo(
    () => geometry.ridges.map((ridge) => ridge.d).join(" "),
    [geometry.ridges],
  );

  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const scanId = `visor-scan-${uid}`;
  const sealId = `visor-seal-${uid}`;
  const clipId = `visor-clip-${uid}`;

  return (
    <div className={cn("fingerprint-visor relative select-none", className)}>
      <svg
        ref={rootRef}
        viewBox={`-70 -46 ${PRINT_WIDTH + 140} ${PRINT_HEIGHT + 92}`}
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Procedural fingerprint ridge map of a loop pattern with four labelled minutiae, shown inside an optical capture frame"
        style={{ "--sweep": 0, "--constellation": 0, "--seal": 0 } as React.CSSProperties}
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
          <clipPath id={clipId}>
            <path d={geometry.outline} />
          </clipPath>
        </defs>

        {/* Precision optical viewfinder */}
        <g className="opacity-70" stroke="var(--line-strong)" strokeWidth="1" fill="none">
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

        <g clipPath={`url(#${clipId})`}>
          {/* Worn base layer. Individual paths only when a hover can lift one of
              them; otherwise the whole layer is a single merged path, which is
              three hundred fewer nodes for the browser to style. */}
          <g
            className={cn("ridge-hover", litRidges && "has-focus")}
            fill="none"
            stroke="var(--ink-muted)"
            strokeWidth={compact ? 1.1 : 1.25}
            strokeLinecap="round"
            style={{ strokeOpacity: "calc(0.16 + var(--sweep) * 0.34)" }}
          >
            {interactive ? (
              geometry.ridges.map((ridge, index) => (
                <path
                  key={`base-${index}`}
                  d={ridge.d}
                  className={cn("ridge-line", litRidges?.has(index) && "is-lit")}
                />
              ))
            ) : (
              <path d={baseLayer} className="ridge-line" />
            )}
          </g>

          <g fill="none" stroke="var(--ink-muted)" strokeWidth="0.62" strokeLinecap="round" opacity="0.34">
            {geometry.incipientRidges.map((path, index) => <path key={`incipient-${index}`} d={path} />)}
          </g>
          <g fill="var(--scan)" opacity="0.72">
            {geometry.pores.map((pore, index) => <circle key={`pore-${index}`} cx={pore.x} cy={pore.y} r={pore.radius} fillOpacity={pore.opacity} />)}
          </g>

          {/* Enhanced layer. Three merged paths instead of fifty six. Their
              opacity follows the same local sweep variable as the beam. */}
          <g
            fill="none"
            stroke="var(--scan)"
            strokeWidth={compact ? 1.2 : 1.45}
            strokeLinecap="round"
            style={{ opacity: "calc(var(--sweep) * 1.5)" }}
          >
            {buckets.paths.map((bucket, index) => (
              <path key={`enh-${index}`} d={bucket.d} strokeOpacity={0.24 + bucket.ink * 0.7} />
            ))}
          </g>
        </g>

        {/* Optical sweep beam. Position and presence both come from --sweep. */}
        <g
          className="sweep-beam pointer-events-none"
          style={{
            transform: `translateY(calc(var(--sweep) * ${PRINT_HEIGHT}px))`,
            opacity: "calc(var(--sweep) * 4)",
          }}
        >
          <rect x={-52} y={-16} width={PRINT_WIDTH + 104} height={26} fill={`url(#${scanId})`} opacity={0.24} />
          <rect x={-52} y={-1} width={PRINT_WIDTH + 104} height={1.2} fill="var(--scan)" />
          <circle cx={-52} cy={0} r={2} fill="var(--scan)" />
          <circle cx={PRINT_WIDTH + 52} cy={0} r={2} fill="var(--scan)" />
        </g>

        {/* Minutiae constellation. Each node carries its own delay, so the
            stagger is a per-node CSS variable rather than a React render. */}
        <g className="constellation" style={{ opacity: "var(--constellation)" }}>
          {geometry.minutiae.map((minutia, index) => {
            const delay = index * 0.08;
            return (
              <g
                key={`minutia-${index}`}
                className={cn("minutia-node", interactive && "cursor-pointer")}
                data-hot={hot === index ? "true" : "false"}
                style={
                  {
                    pointerEvents: interactive ? "auto" : "none",
                    "--local": `min(1, max(0, (var(--constellation) - ${delay}) / 0.4))`,
                  } as React.CSSProperties
                }
                aria-hidden="true"
                onMouseEnter={interactive ? () => setHot(index) : undefined}
                onMouseLeave={interactive ? () => setHot(null) : undefined}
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
                  className="minutia-ring"
                  cx={minutia.x}
                  cy={minutia.y}
                  r="5"
                  fill="none"
                  stroke="var(--scan)"
                  strokeWidth="0.9"
                />
                <circle
                  className="minutia-core"
                  cx={minutia.x}
                  cy={minutia.y}
                  r="1.9"
                  fill={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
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
                {showCallouts && CALLOUTS[index]
                  ? (() => {
                      const config = CALLOUTS[index];
                      const callout = calloutPath(minutia, config.side);
                      return (
                        <g className="minutia-callout">
                          <path
                            d={callout.d}
                            fill="none"
                            stroke={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                            strokeWidth="0.8"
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
                          >
                            {config.label}
                          </text>
                        </g>
                      );
                    })()
                  : null}
              </g>
            );
          })}
        </g>

        {/* Verified seal */}
        <g className="seal-group" style={{ opacity: "var(--seal)" }}>
          <circle cx={PRINT_WIDTH / 2} cy={PRINT_HEIGHT / 2} r={244} fill={`url(#${sealId})`} opacity={0.5} />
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

      {/* Live telemetry chips anchored to the art. They read the same variables,
          so they stay in step without a single React render. */}
      <div className="pointer-events-none absolute -left-2 top-6 hidden flex-col gap-1.5 sm:flex">
        <TelemetryChip
          label="MobileNetV2"
          value="9.33 MB"
          note="~8.1 ms"
          active="calc((var(--sweep) - 0.2) * 8)"
        />
        <TelemetryChip
          label="ResNet50"
          value="23.94 MB"
          note="~34.2 ms"
          active="calc((var(--sweep) - 0.55) * 8)"
        />
      </div>
      <div className="pointer-events-none absolute -right-2 bottom-8 hidden flex-col items-end gap-1.5 sm:flex">
        <TelemetryChip
          label="CLAHE"
          value="8 x 8 tiles"
          note="clip 2.0"
          active="calc((var(--sweep) - 0.1) * 8)"
          align="right"
        />
        <TelemetryChip
          label="Minutiae"
          value={`${geometry.minutiae.length} locks`}
          note="ridge map"
          active="calc((var(--constellation) - 0.5) * 8)"
          align="right"
        />
      </div>
    </div>
  );
}

/**
 * A chip whose on state is driven by a computed 0..1 alpha. `active` is a CSS
 * expression rather than a boolean so the parent never has to re-render.
 */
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
  active: string;
  align?: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "telemetry-chip rounded-md border px-2 py-1",
        align === "right" && "text-right",
      )}
      style={{ "--on": active } as React.CSSProperties}
    >
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] opacity-70">{label}</p>
      <p className="font-mono text-[11px] tabular leading-tight">{value}</p>
      <p className="font-mono text-[9px] tabular leading-tight opacity-60">{note}</p>
    </div>
  );
}
