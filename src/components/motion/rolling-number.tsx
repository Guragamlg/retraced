"use client";

import * as React from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { EASE_OPTICAL } from "@/lib/motion";

export function RollingNumber({ value, decimals = 0, suffix = "", className }: { value: number; decimals?: number; suffix?: string; className?: string }) {
  const reduce = useReducedMotion();
  const number = useMotionValue(value);
  const label = useTransform(number, (current) => `${current.toFixed(decimals)}${suffix}`);
  React.useEffect(() => {
    const controls = animate(number, value, { duration: reduce ? 0 : 0.42, ease: EASE_OPTICAL });
    return controls.stop;
  }, [number, value, reduce, decimals, suffix]);
  return <motion.span className={className}>{label}</motion.span>;
}
