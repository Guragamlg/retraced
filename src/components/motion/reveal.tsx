"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Section entrance. One orchestrated reveal per section, not a scatter of
 * hover tricks: children stagger in once, then stay still.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article";
}) {
  const reduce = useReducedMotion();
  const Component = motion[as];
  return (
    <Component
      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-12% 0px -8% 0px" }}
      transition={{ duration: reduce ? 0 : 0.65, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </Component>
  );
}

/** A drawn SVG rule that animates its own path when scrolled into view. */
export function DrawnRule({
  className,
  vertical = false,
  delay = 0,
}: {
  className?: string;
  vertical?: boolean;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <svg
      className={cn(vertical ? "h-full w-px" : "h-px w-full", className)}
      viewBox={vertical ? "0 0 1 100" : "0 0 100 1"}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <motion.line
        x1="0"
        y1="0"
        x2={vertical ? 0 : 100}
        y2={vertical ? 100 : 0}
        stroke="var(--line-strong)"
        strokeWidth="1"
        initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.1, delay, ease: "easeOut" }}
      />
    </svg>
  );
}
