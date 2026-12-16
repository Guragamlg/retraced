"use client";

import * as React from "react";

/**
 * Cursor-tracked spotlight coordinates.
 *
 * Cards that carry the `.spotlight` class paint a radial highlight at
 * `--mouse-x`/`--mouse-y`. Writing those two properties on mousemove keeps the
 * effect in CSS: React re-renders nothing while the pointer moves, and the
 * values are removed on leave so a stale highlight never sticks after a layout
 * change.
 *
 * Attach the returned handlers to any element with `className="spotlight"`.
 * Handlers are attached only for a fine pointer: a touch device has no cursor
 * to track, and running the reads on every touch move is pure cost.
 */
export function useCursorSpotlight() {
  const [fine, setFine] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const onMouseMove = React.useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (!fine) return;
      const target = event.currentTarget;
      const box = target.getBoundingClientRect();
      target.style.setProperty("--mouse-x", `${event.clientX - box.left}px`);
      target.style.setProperty("--mouse-y", `${event.clientY - box.top}px`);
    },
    [fine],
  );

  const onMouseLeave = React.useCallback((event: React.MouseEvent<HTMLElement>) => {
    event.currentTarget.style.removeProperty("--mouse-x");
    event.currentTarget.style.removeProperty("--mouse-y");
  }, []);

  return { onMouseMove, onMouseLeave };
}
