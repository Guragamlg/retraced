"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, Contrast, Eclipse, Moon, RotateCcw, Sun, Type } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useLanguage } from "@/components/theme/language-provider";
import { cn } from "@/lib/utils";
import type { ThemeId } from "@/lib/theme";

const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  short: string;
  note: string;
  icon: React.ComponentType<{ className?: string }>;
  swatch: [string, string, string];
}> = [
  {
    id: "dark",
    label: "Obsidian Optical",
    short: "Obsidian",
    note: "Deep sapphire glass, electric cyan scan",
    icon: Moon,
    swatch: ["#060911", "#0d1526", "#00e5ff"],
  },
  {
    id: "light",
    label: "Archival Paper",
    short: "Archival",
    note: "Warm parchment, optical teal, heritage maroon",
    icon: Sun,
    swatch: ["#f4f0e6", "#fffdf9", "#0d9488"],
  },
  {
    id: "high-contrast",
    label: "High Contrast",
    short: "High contrast",
    note: "Pure black, laser yellow, no translucency",
    icon: Contrast,
    swatch: ["#000000", "#0a0a0a", "#ffe600"],
  },
  {
    id: "low-contrast",
    label: "Low Contrast",
    short: "Calm",
    note: "Warm slate dusk, sage cyan, soft sand text",
    icon: Eclipse,
    swatch: ["#1c212b", "#252b36", "#7bb0ba"],
  },
];

/**
 * The single accessibility drawer behind the top-right control.
 *
 * Colour mode and language register live here rather than in the navbar so the
 * bar stays a navigation surface. Both controls persist to storage, and both
 * are applied by an inline bootstrap before first paint.
 */
export function ControlsDrawer() {
  const { theme, setTheme } = useTheme();
  const { mode, setMode } = useLanguage();
  const [open, setOpen] = React.useState(false);

  const active = THEME_OPTIONS.find((option) => option.id === theme) ?? THEME_OPTIONS[0];

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Display and language controls"
          className={cn(
            "group relative grid h-9 w-9 place-items-center rounded-lg border text-ink-muted transition-colors",
            open
              ? "border-scan/60 bg-scan/10 text-scan"
              : "border-line bg-surface/60 hover:border-line-strong hover:text-ink",
          )}
        >
          <span className="flex flex-col items-center gap-[3px]" aria-hidden="true">
            <span className="h-[1.5px] w-4 rounded-full bg-current" />
            <span className="h-[1.5px] w-4 rounded-full bg-current" />
            <span className="h-[1.5px] w-2.5 self-end rounded-full bg-current opacity-70" />
          </span>
          <span
            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-canvas bg-scan motion-scan-pulse"
            aria-hidden="true"
          />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={10}
          align="end"
          collisionPadding={14}
          className="glass-panel z-[80] w-[min(92vw,21rem)] overflow-hidden rounded-2xl p-1.5"
        >
          <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
              display and access
            </p>
            <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-scan">
              <span className="h-1 w-1 rounded-full bg-scan" />
              {active.short}
            </span>
          </div>

          <fieldset className="px-1">
            <legend className="px-1.5 pb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              colour mode
            </legend>
            <div className="space-y-0.5">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const checked = option.id === theme;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={checked}
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors",
                      checked ? "bg-surface-hover" : "hover:bg-surface-hover",
                    )}
                  >
                    <span className="flex shrink-0 overflow-hidden rounded-md border border-line">
                      {option.swatch.map((colour) => (
                        <span
                          key={colour}
                          className="h-6 w-1.5"
                          style={{ backgroundColor: colour }}
                        />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <Icon className="h-3 w-3 text-ink-faint" aria-hidden="true" />
                        <span className="truncate text-[12.5px] font-medium text-ink">
                          {option.short}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                        {option.note}
                      </span>
                    </span>
                    {checked ? <Check className="h-3.5 w-3.5 shrink-0 text-scan" /> : null}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mx-1 my-1.5 h-px bg-line" />

          <fieldset className="px-1 pb-1">
            <legend className="px-1.5 pb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              reading level
            </legend>
            <button
              type="button"
              role="switch"
              aria-checked={mode === "simple"}
              onClick={() => setMode(mode === "simple" ? "standard" : "simple")}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl border px-2 py-2 text-left transition-colors",
                mode === "simple"
                  ? "border-scan/50 bg-scan/10"
                  : "border-line hover:border-line-strong",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-lg border",
                  mode === "simple"
                    ? "border-scan/40 bg-scan/15 text-scan"
                    : "border-line text-ink-faint",
                )}
              >
                <Type className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-medium text-ink">
                  {mode === "simple" ? "Simple language" : "Standard technical"}
                </span>
                <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                  {mode === "simple"
                    ? "plain steps, no jargon"
                    : "turn on for plain steps"}
                </span>
              </span>
              <span
                className={cn(
                  "relative h-5 w-9 shrink-0 rounded-full border transition-colors",
                  mode === "simple" ? "border-scan/60 bg-scan/30" : "border-line bg-surface-hover",
                )}
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3.5 w-3.5 rounded-full transition-transform",
                    mode === "simple"
                      ? "translate-x-[1.1rem] bg-scan"
                      : "translate-x-0.5 bg-ink-faint",
                  )}
                />
              </span>
            </button>
          </fieldset>

          <div className="mx-1 mt-1 h-px bg-line" />

          <button
            type="button"
            onClick={() => {
              setTheme("dark");
              setMode("standard");
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset to Obsidian, standard language
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
