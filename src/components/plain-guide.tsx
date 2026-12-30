"use client";

import * as React from "react";
import { ChevronDown, ListChecks, Sparkles } from "lucide-react";
import { useCopy } from "@/components/theme/language-provider";
import { cn } from "@/lib/utils";
import type { GuideStep } from "@/lib/copy";

/**
 * The plain language banner.
 *
 * Renders nothing at all in standard mode, so the technical interface is
 * uncluttered for operators and the guide appears only when it was asked for.
 * It is also a disclosure rather than a wall of text: the first step is always
 * visible and the rest sit behind one tap.
 */
export function PlainGuide({
  eyebrow,
  lead,
  steps,
  className,
  defaultOpen = true,
  compact = false,
}: {
  eyebrow: string;
  lead: string;
  steps: readonly GuideStep[];
  className?: string;
  defaultOpen?: boolean;
  compact?: boolean;
}) {
  const { simple } = useCopy();
  const [open, setOpen] = React.useState(defaultOpen);

  if (!simple) return null;

  return (
    <section
      aria-label={eyebrow}
      className={cn(
        "relative overflow-hidden rounded-xl border border-scan/35 bg-scan/[0.07]",
        compact ? "p-3" : "p-4",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-scan/15 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative flex items-start gap-2.5">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-scan/40 bg-scan/10 text-scan">
          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-scan">
              {eyebrow}
            </p>
            <p className="text-[12.5px] text-ink">{lead}</p>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="mt-1.5 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink"
          >
            {open ? "Hide the steps" : `Show the ${steps.length} steps`}
            <ChevronDown
              className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>

          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <ol className="mt-2.5 space-y-2.5">
                {steps.map((step, index) => (
                  <li key={step.title} className="flex gap-2.5">
                    <span
                      className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-scan/40 bg-canvas/60 font-mono text-[10px] tabular text-scan"
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium leading-snug text-ink">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                        {step.body}
                      </p>
                      {step.jargon ? (
                        <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
                          {step.jargon.term}
                          <span className="mx-1 normal-case tracking-normal">means</span>
                          <span className="normal-case tracking-normal text-ink-muted">
                            {step.jargon.plain}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * A single inline plain sentence, for places where a full banner would be too
 * much: under a control, inside a results panel.
 */
export function PlainHint({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { simple } = useCopy();
  if (!simple) return null;
  return (
    <p
      className={cn(
        "mt-1.5 flex items-start gap-1.5 rounded-md border border-scan/25 bg-scan/[0.06] px-2 py-1.5 text-[11.5px] leading-relaxed text-ink-muted",
        className,
      )}
    >
      <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-scan" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
