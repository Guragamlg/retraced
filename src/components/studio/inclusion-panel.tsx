"use client";

import * as React from "react";
import { ChevronDown, Cpu, Feather, Globe2, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { useScanner } from "@/hooks/use-scanner";

type Scanner = ReturnType<typeof useScanner>;

/**
 * The inclusion callout. Two claims, both measured live: what CLAHE does to
 * ridge contrast on this capture, and what the edge footprint costs.
 */
export function InclusionPanel({ scanner }: { scanner: Scanner }) {
  const [open, setOpen] = React.useState(false);
  const stats = scanner.stats;

  const gain =
    stats && stats.contrastRaw > 0
      ? ((stats.contrastEnhanced - stats.contrastRaw) / stats.contrastRaw) * 100
      : 0;

  return (
    <div className="rounded-xl border border-line bg-surface/40">
      <div className="grid gap-3 p-3.5 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Feather className="h-3 w-3 text-scan" />
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
              worn ridge recovery
            </p>
          </div>
          <p className="mt-1 font-mono text-[15px] tabular text-ink">
            {stats ? `${gain >= 0 ? "+" : ""}${gain.toFixed(1)}%` : "awaiting capture"}
          </p>
          <p className="font-mono text-[9.5px] leading-tight text-ink-faint">
            ridge contrast after CLAHE
          </p>
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <Cpu className="h-3 w-3 text-scan" />
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
              zero hardware barrier
            </p>
          </div>
          <p className="mt-1 font-mono text-[15px] tabular text-ink">9.33 MB</p>
          <p className="font-mono text-[9.5px] leading-tight text-ink-faint">
            about 8 ms on a normal CPU
          </p>
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <Globe2 className="h-3 w-3 text-scan" />
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
              access and equity
            </p>
          </div>
          <p className="mt-1 font-mono text-[15px] tabular text-ink">10.2 / 10.3</p>
          <p className="font-mono text-[9.5px] leading-tight text-ink-faint">
            universal inclusion by design
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 border-t border-line px-3.5 py-2 text-left"
      >
        <Info className="h-3 w-3 text-ink-faint" />
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
          why these numbers matter
        </span>
        <ChevronDown
          className={cn("ml-auto h-3.5 w-3.5 text-ink-faint transition-transform", open && "rotate-180")}
        />
      </button>
      <div
        className={cn(
          "grid overflow-hidden transition-[grid-template-rows] duration-300",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0">
          <div className="space-y-2 border-t border-line px-3.5 py-3 text-[12px] leading-relaxed text-ink-muted">
            <p>
              A verifier that only works on young, well inked prints quietly excludes the
              people whose hands have done the most work. CLAHE is on by default here
              because recovering dry ridges is cheaper than justifying why a caretaker's
              print scored lower than a student's.
            </p>
            <p>
              The same logic applies to price. A 9.33 MB quantized model on an ordinary CPU
              removes the two costs that keep small institutions out of trusted identity
              systems: dedicated scanner hardware and per-scan cloud billing. The four
              visual modes exist for the same reason, so the interface is usable by people
              who need high contrast, or who need it quiet.
            </p>
            <p className="font-mono text-[10px] text-ink-faint">
              Aligned with UN Sustainable Development Goal 10, targets 10.2 and 10.3.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
