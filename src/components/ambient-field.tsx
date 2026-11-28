"use client";

import * as React from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Fixed ambient environment. Three layers: a soft radial mesh, a calibration
 * dot matrix, and two slow-drifting light orbs. High contrast disables the
 * orbs through CSS, and reduced motion stops the drift entirely.
 */
export function AmbientField() {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  return (
    <div className="ambient-field" aria-hidden="true">
      <div className="ambient-mesh" />
      <div className="ambient-grid" />
      <div className="ambient-reticule" />
      {mounted && !reduce ? (
        <>
          <div
            className="ambient-orb motion-drift"
            style={{
              width: "30rem",
              height: "30rem",
              top: "-8rem",
              left: "-6rem",
              background:
                "radial-gradient(circle at 45% 45%, var(--mesh-a), transparent 68%)",
            }}
          />
          <div
            className="ambient-orb motion-drift"
            style={{
              width: "26rem",
              height: "26rem",
              top: "42%",
              right: "-8rem",
              animationDelay: "-12s",
              background:
                "radial-gradient(circle at 45% 45%, var(--mesh-b), transparent 70%)",
            }}
          />
        </>
      ) : null}
    </div>
  );
}
