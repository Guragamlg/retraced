"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-line bg-canvas-deep/60 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus-visible:border-scan/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan/30 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-20 w-full rounded-lg border border-line bg-canvas-deep/60 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus-visible:border-scan/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan/30 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full appearance-none rounded-lg border border-line bg-canvas-deep/60 px-3 py-2 text-sm text-ink transition-colors focus-visible:border-scan/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan/30",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
