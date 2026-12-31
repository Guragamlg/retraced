"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Activity, ArrowUpRight, Beaker, Command, FileText, Fingerprint, MonitorCog, Moon, Play, Search, ShieldCheck, Sun, X } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useLanguage } from "@/components/theme/language-provider";
import type { ThemeId } from "@/lib/theme";

const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: "dark", label: "Obsidian Optical" },
  { id: "light", label: "Archival Paper" },
  { id: "high-contrast", label: "High Contrast" },
  { id: "low-contrast", label: "Low Contrast" },
];

type Entry = { label: string; hint: string; icon: React.ComponentType<{ className?: string }>; href?: string; action?: () => void };

export function CommandPalette({ triggerClassName = "" }: { triggerClassName?: string }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { setTheme } = useTheme();
  const { simple, toggleSimple } = useLanguage();

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const entries = React.useMemo<Entry[]>(() => [
    { label: "Overview", hint: "Open home", icon: Fingerprint, href: "/" },
    { label: "Live Judge Test", hint: "Clean enrollment, then damaged probe", icon: Play, href: "/studio?mode=live-test" },
    { label: "Forensic Lab", hint: "Open local computer vision tools", icon: Beaker, href: "/lab" },
    { label: "Security Lab", hint: "Open live cryptography and threat model", icon: ShieldCheck, href: "/security" },
    { label: "Dashboard", hint: "Open audit command center", icon: Activity, href: "/dashboard" },
    { label: "Pitch Deck", hint: "Open the offline 12-slide deck", icon: ArrowUpRight, href: "/deck" },
    { label: "Judge Brief", hint: "Open the printable one-page brief", icon: FileText, href: "/brief" },
    ...THEMES.map((theme) => ({ label: `Theme: ${theme.label}`, hint: "Switch visual theme", icon: MonitorCog, action: () => setTheme(theme.id) })),
    { label: simple ? "Use standard language" : "Use Simple Language", hint: "Switch reading level", icon: simple ? Sun : Moon, action: toggleSimple },
    { label: "Run Local CPU Benchmark", hint: "Measure this browser device", icon: Activity, action: () => {
      const target = document.getElementById("local-cpu-benchmark");
      if (target) {
        window.dispatchEvent(new CustomEvent("retraced:run-benchmark"));
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        try { window.sessionStorage.setItem("retraced-benchmark-pending", "1"); } catch { /* The benchmark remains available after navigation. */ }
        router.push("/");
      }
    } },
    { label: "Take 60s Tour", hint: "Start the guided overview", icon: Command, action: () => {
      if (window.location.pathname !== "/") {
        try { window.sessionStorage.setItem("retraced-tour-pending", "1"); } catch { /* Tour remains available from the home page. */ }
        router.push("/");
      } else {
        window.dispatchEvent(new CustomEvent("retraced:start-tour"));
      }
    } },
  ], [setTheme, simple, toggleSimple, router]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = normalizedQuery
    ? entries.filter((entry) => `${entry.label} ${entry.hint}`.toLocaleLowerCase().includes(normalizedQuery))
    : entries;

  const run = (entry: Entry) => {
    setOpen(false);
    if (entry.href) router.push(entry.href);
    else entry.action?.();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open command palette" className={`inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface/70 px-2.5 text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan ${triggerClassName}`}>
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden font-mono text-[9px] uppercase tracking-[0.08em] sm:inline">Search</span>
        <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[8px] text-ink-faint sm:inline">⌘ K</kbd>
      </button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[120] bg-canvas/78" />
          <Dialog.Content className="optical-aperture optical-reticle fixed left-1/2 top-[12vh] z-[121] w-[min(92vw,42rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_32px_120px_rgba(0,0,0,0.55)] focus:outline-none">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-4 w-4 shrink-0 text-scan" aria-hidden="true" />
              <Dialog.Title className="sr-only">Retraced command palette</Dialog.Title>
              <Dialog.Description className="sr-only">Search routes and actions. Use arrow keys to move, Enter to run, Escape to close.</Dialog.Description>
              <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a route or action..." className="h-14 min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint" aria-label="Search commands" />
              <Dialog.Close asChild><button type="button" className="grid h-9 w-9 place-items-center rounded-lg text-ink-faint hover:bg-surface-hover hover:text-ink" aria-label="Close command palette"><X className="h-4 w-4" /></button></Dialog.Close>
            </div>
            <div className="max-h-[min(60vh,34rem)] overflow-y-auto p-2" aria-label="Commands">
              {filtered.length ? filtered.map((entry) => <button key={entry.label} type="button" onClick={() => run(entry)} className="group flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-canvas-deep text-scan"><entry.icon className="h-4 w-4" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-ink">{entry.label}</span><span className="mt-0.5 block truncate text-[10px] text-ink-faint">{entry.hint}</span></span>{entry.href ? <ArrowUpRight className="h-3.5 w-3.5 text-ink-faint" aria-hidden="true" /> : null}</button>) : <p className="px-4 py-8 text-center text-[12px] text-ink-muted">No command found. Try a shorter search.</p>}
            </div>
            <div className="flex items-center justify-between border-t border-line px-4 py-2.5 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint"><span>Local commands</span><span><kbd className="rounded border border-line px-1">ESC</kbd> Close</span></div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
