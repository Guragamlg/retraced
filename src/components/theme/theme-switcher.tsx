"use client";

import * as React from "react";
import { Check, Contrast, Eclipse, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";
import type { ThemeId } from "@/lib/theme";

const OPTIONS: Array<{
  id: ThemeId;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dark", label: "Obsidian Optical", short: "Dark", icon: Moon },
  { id: "light", label: "Archival Paper", short: "Light", icon: Sun },
  { id: "high-contrast", label: "High Contrast", short: "Max", icon: Contrast },
  { id: "low-contrast", label: "Low Contrast", short: "Calm", icon: Eclipse },
];

export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div
        className="flex items-center gap-0.5 rounded-full border border-line bg-surface/70 p-0.5"
        role="group"
        aria-label="Colour mode"
      >
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = option.id === theme;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              aria-pressed={active}
              title={option.label}
              className={cn(
                "group relative grid h-7 w-7 place-items-center rounded-full transition-colors duration-200",
                active
                  ? "bg-scan/15 text-scan"
                  : "text-ink-faint hover:bg-surface-hover hover:text-ink-muted",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="sr-only">{option.label}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        className="ml-1 hidden h-7 items-center gap-1.5 rounded-full border border-line px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink xl:inline-flex"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-scan" />
        {OPTIONS.find((option) => option.id === theme)?.short ?? "Dark"}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Colour mode"
          className="glass-panel absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-2xl p-1.5"
        >
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = option.id === theme;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setTheme(option.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                  active ? "bg-surface-hover" : "hover:bg-surface-hover",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-lg border",
                    active ? "border-scan/40 text-scan" : "border-line text-ink-faint",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[13px] font-medium text-ink">{option.short}</span>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                    {option.label}
                  </span>
                </span>
                {active ? <Check className="h-3.5 w-3.5 text-scan" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
