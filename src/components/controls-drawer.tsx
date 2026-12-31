"use client";

import * as React from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Contrast, Eclipse, FileText, Moon, RotateCcw, ShieldCheck, Sun, Type, X } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useLanguage } from "@/components/theme/language-provider";
import { cn } from "@/lib/utils";
import { InstrumentLed } from "@/components/ui/instrument-led";
import { AcousticToggle } from "@/components/acoustic-toggle";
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
          <InstrumentLed state={open ? "scanning" : "standby"} className="absolute -right-0.5 -top-0.5 border-2 border-canvas" />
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
          <div className="px-1 py-1"><AcousticToggle /></div>
          <Link href="/brief" className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"><FileText className="h-3.5 w-3.5 text-scan" aria-hidden="true" />{mode === "simple" ? "Print judge sheet" : "Judge technical brief"}</Link>
          <SecurityThreatModel simple={mode === "simple"} />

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

function SecurityThreatModel({ simple }: { simple: boolean }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11.5px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-scan" aria-hidden="true" />
          {simple ? "How data stays private" : "Security and threat model"}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-canvas/75" />
        <Dialog.Content className="optical-aperture fixed left-1/2 top-1/2 z-[91] max-h-[min(88dvh,780px)] w-[min(94vw,680px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line-strong bg-canvas p-4 shadow-[0_24px_80px_rgba(0,0,0,0.4)] sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="mono-label">security and scope</p>
              <Dialog.Title className="mt-1 font-display text-[21px] font-medium text-ink">
                {simple ? "What stays on this device" : "Security and threat model"}
              </Dialog.Title>
              <Dialog.Description className="mt-1 max-w-xl text-[12px] leading-relaxed text-ink-muted">
                {simple
                  ? "A clear view of what this browser protects, and what it cannot promise."
                  : "Trust boundaries, key handling, partial-print trade-offs and the limits of the evaluation."}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close security and threat model" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-ink-muted hover:bg-surface-hover hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <ThreatCard title={simple ? "Device boundary" : "Client-side trust boundary"}>
              {simple
                ? "Print pixels and matching run in this browser. Saved templates are encrypted before they reach the database. The browser, device and loaded page must still be trusted."
                : "Capture pixels, preprocessing and inference run in the browser. Supabase can receive encrypted template bytes plus account and scan metadata. The browser runtime, device and page scripts are inside the trust boundary. A compromised device or script could access data while unlocked."}
            </ThreatCard>
            <ThreatCard title="AES-256-GCM key lifecycle">
              {simple
                ? "A 256-bit key is made in this browser and kept in its local key store. Each saved template uses a fresh random 12-byte IV. A backup may contain key material, so protect it."
                : "The browser generates an extractable AES-256-GCM key and stores it in IndexedDB. Each template is sealed with a fresh random 96-bit IV. Optional passphrase recovery wraps the key with PBKDF2. Explicit backup can export raw key material or a wrapped copy. Supabase has no decryption key."}
            </ThreatCard>
            <ThreatCard title={simple ? "Partial print and fake print" : "Occlusion and presentation attacks"}>
              {simple
                ? "Matching some visible ridges can help with a worn or partly covered print. That does not prove a finger is real. A photo or mold may still fool a reader without anti-spoof checks."
                : "Occlusion tolerance can preserve continuity when ridges are missing, but it is not liveness detection. This application does not claim presentation-attack resistance. A spoof may pass unless a suitable sensor and independently tested anti-spoof controls are used."}
            </ThreatCard>
            <ThreatCard title="ISO/IEC 19795 evaluation scope">
              {simple
                ? "The landing slider is an example only. It is not a certified test. Real error rates need a defined group of people, sensor, test plan and independent results."
                : "ISO/IEC 19795 provides biometric performance testing and reporting guidance. The landing FAR, FRR and EER explorer is a conceptual simulation, not a conformance test, certification or measured result. Valid claims need a defined population, protocol, sensor conditions and independent evaluation."}
            </ThreatCard>
          </div>

          <p className="mt-4 rounded-xl border border-warn/35 bg-warn/5 p-3 text-[10.5px] leading-relaxed text-ink-muted">
            {simple
              ? "Do not use a match alone to make a high impact decision. Get consent and keep a human review path."
              : "Do not treat a match as proof of identity or use it as the only basis for a high impact decision. Obtain appropriate consent, keep a human review path and validate the exact deployment."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ThreatCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface/45 p-3">
      <h3 className="font-display text-[13px] font-medium text-ink">{title}</h3>
      <p className="mt-1.5 text-[11px] leading-[1.6] text-ink-muted">{children}</p>
    </section>
  );
}
