"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "scan" | "seal" | "good" | "warn" | "crit";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "border-line text-ink-muted",
    scan: "border-scan/40 bg-scan/10 text-scan",
    seal: "border-seal/40 bg-seal/10 text-seal",
    good: "border-good/40 bg-good/10 text-good",
    warn: "border-warn/40 bg-warn/10 text-warn",
    crit: "border-crit/40 bg-crit/10 text-crit",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: {
  index?: string;
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" && "items-center text-center",
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        {index ? (
          <span className="font-mono text-[11px] tabular text-ink-faint">{index}</span>
        ) : null}
        <span className="h-px w-8 bg-line-strong" />
        <span className="mono-label">{eyebrow}</span>
      </div>
      <h2 className="max-w-2xl text-[clamp(1.75rem,3.4vw,2.6rem)] font-semibold leading-[1.08] text-ink">
        {title}
      </h2>
      {description ? (
        <p className="max-w-xl text-[15px] leading-relaxed text-ink-muted">{description}</p>
      ) : null}
    </div>
  );
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-canvas-deep/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <DialogPrimitive.Content
          className={cn(
            "glass-panel fixed left-1/2 top-1/2 z-[91] w-[min(94vw,34rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 shadow-2xl focus:outline-none",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="font-display text-lg font-semibold text-ink">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close
              className="rounded-md p-1 text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Meter({
  value,
  tone = "scan",
  className,
}: {
  value: number;
  tone?: "scan" | "seal" | "good" | "warn" | "crit";
  className?: string;
}) {
  const tones: Record<string, string> = {
    scan: "bg-scan",
    seal: "bg-seal",
    good: "bg-good",
    warn: "bg-warn",
    crit: "bg-crit",
  };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-line", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", tones[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent",
        className,
      )}
      aria-hidden="true"
    />
  );
}
