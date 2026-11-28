"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A magnetic pointer wrapper for primary calls to action.
 *
 * The element leans toward the cursor by a few pixels while the pointer is over
 * it, then springs back on leave. The offset is written to CSS custom
 * properties, so the movement is a compositor transform and React never
 * re-renders during the gesture.
 *
 * The whole effect is disabled when the viewer prefers reduced motion: no
 * transform is applied and the element behaves like a normal button.
 */
export function useReducedMotion() {
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function Magnetic({
  strength = 5,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { strength?: number }) {
  const reduced = useReducedMotion();
  const ref = React.useRef<HTMLSpanElement>(null);

  const onMouseMove = React.useCallback(
    (event: React.MouseEvent<HTMLSpanElement>) => {
      if (reduced) return;
      const node = ref.current;
      if (!node) return;
      const box = node.getBoundingClientRect();
      const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
      const dy = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
      node.style.setProperty("--pull-x", `${(dx * strength).toFixed(2)}px`);
      node.style.setProperty("--pull-y", `${(dy * strength * 0.6).toFixed(2)}px`);
    },
    [reduced, strength],
  );

  const onMouseLeave = React.useCallback(() => {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty("--pull-x", "0px");
    node.style.setProperty("--pull-y", "0px");
  }, []);

  return (
    <span
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={cn("magnetic inline-flex", className)}
      {...props}
    >
      {children}
    </span>
  );
}
