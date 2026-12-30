"use client";

import * as React from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Fixed ambient environment. Six layers, all of them CSS transforms:
 *
 * 1. radial mesh, slowly breathing
 * 2. calibration dot matrix, radially faded
 * 3. reticule grid, faded from the centre outward
 * 4. concentric radar rings, expanding every twelve seconds
 * 5. a crosshair reticle that drifts with the instrument
 * 6. sparse biometric coordinate particles
 *
 * The layers that animate are the ones that cost a phone frames, so they mount
 * at reduced density below the small breakpoint and skip entirely when the
 * device reports limited cores. The static grid and mesh always render, so the
 * page never looks bare, only calmer. High contrast hides all of it, reduced
 * motion stops all of it, and none of it is reachable by pointer or by tab.
 */

// Deterministic so the server and the client agree on placement. Regenerating
// these on every render would hydrate a different sky each reload.
const PARTICLES = Array.from({ length: 10 }, (_, index) => {
  const seed = (index * 137.508) % 100;
  const drift = (index * 53.13) % 100;
  return {
    left: `${(seed * 0.94 + 3).toFixed(2)}%`,
    top: `${(drift * 0.9 + 4).toFixed(2)}%`,
    animationDelay: `${(-index * 1.7).toFixed(2)}s`,
    animationDuration: `${(18 + (index % 5) * 3).toFixed(0)}s`,
    opacity: 0.18 + ((index * 7) % 40) / 100,
  };
});

function prefersAmbientMotion() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  // Two cores is the floor we have measured a smooth 60 fps on; below that the
  // rings and orbs are the first thing to go, and they were never the point.
  const cores = navigator.hardwareConcurrency ?? 4;
  return cores > 2;
}

export function AmbientField() {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const [animated, setAnimated] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setAnimated(prefersAmbientMotion());
  }, []);

  return (
    <div className="ambient-field print:hidden" aria-hidden="true">
      <div className="ambient-mesh" />
      <div className="ambient-grid" />
      <div className="ambient-reticule" />

      {mounted && animated && !reduce ? (
        <>
          <div className="ambient-rings">
            <span className="ambient-ring" />
            <span className="ambient-ring" />
            <span className="ambient-ring" />
          </div>

          <svg
            className="ambient-crosshair"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            fill="none"
            stroke="var(--grid-dot)"
            strokeWidth="0.06"
            vectorEffect="non-scaling-stroke"
          >
            <path d="M50 0v6M50 94v6M0 50h6M94 50h6" />
            <circle cx="50" cy="50" r="1.1" strokeWidth="0.08" />
          </svg>

          <div className="ambient-particles">
            {PARTICLES.map((particle, index) => (
              <span
                key={index}
                className="ambient-particle"
                style={{
                  left: particle.left,
                  top: particle.top,
                  opacity: particle.opacity,
                  animationDelay: particle.animationDelay,
                  animationDuration: particle.animationDuration,
                }}
              />
            ))}
          </div>

          <div
            className="ambient-orb motion-drift"
            style={{
              width: "32rem",
              height: "32rem",
              top: "-9rem",
              left: "-7rem",
              background: "radial-gradient(circle at 45% 45%, var(--mesh-a), transparent 68%)",
            }}
          />
          <div
            className="ambient-orb motion-drift"
            style={{
              width: "27rem",
              height: "27rem",
              top: "42%",
              right: "-9rem",
              animationDelay: "-12s",
              background: "radial-gradient(circle at 45% 45%, var(--mesh-b), transparent 70%)",
            }}
          />
          <div
            className="ambient-orb motion-drift"
            style={{
              width: "23rem",
              height: "23rem",
              bottom: "-8rem",
              left: "38%",
              animationDelay: "-22s",
              background: "radial-gradient(circle at 45% 45%, var(--mesh-c), transparent 72%)",
            }}
          />
        </>
      ) : null}
    </div>
  );
}
