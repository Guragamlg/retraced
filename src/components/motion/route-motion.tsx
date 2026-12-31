"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { EASE_OPTICAL } from "@/lib/motion";

/** Route content shifts only through compositor-safe opacity and transform. */
export function RouteMotion({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={reduce ? false : { opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 1 } : { opacity: 0, y: -3 }}
        transition={{ duration: reduce ? 0 : 0.28, ease: EASE_OPTICAL }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
