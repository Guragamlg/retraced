"use client";

export function BriefPrintButton() {
  return <button type="button" onClick={() => window.print()} className="min-h-11 rounded-full border border-line-strong px-4 font-mono text-[10px] uppercase tracking-[0.1em] text-ink hover:border-scan hover:text-scan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan">Print or save PDF</button>;
}
