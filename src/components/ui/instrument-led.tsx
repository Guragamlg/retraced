import * as React from "react";
import { cn } from "@/lib/utils";

type LedState = "standby" | "scanning" | "verified" | "reject";
export function InstrumentLed({ state = "standby", label, className }: { state?: LedState; label?: string; className?: string }) {
  return <span className={cn("instrument-led", `instrument-led-${state}`, className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
