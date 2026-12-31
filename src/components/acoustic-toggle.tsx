"use client";

import * as React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { getInstrumentAudioEnabled, restoreInstrumentAudioPreference, setInstrumentAudioEnabled } from "@/lib/acoustics";

export function AcousticToggle({ compact = false }: { compact?: boolean }) {
  const [enabled, setEnabled] = React.useState(false);
  React.useEffect(() => {
    restoreInstrumentAudioPreference(); setEnabled(getInstrumentAudioEnabled());
    const sync = (event: Event) => setEnabled(Boolean((event as CustomEvent<boolean>).detail));
    window.addEventListener("retraced:audio-change", sync);
    return () => window.removeEventListener("retraced:audio-change", sync);
  }, []);
  const Icon = enabled ? Volume2 : VolumeX;
  return <button type="button" role="switch" aria-checked={enabled} aria-label={enabled ? "Instrument sound on" : "Instrument sound off"} onClick={() => { const next = !enabled; setInstrumentAudioEnabled(next); setEnabled(next); window.dispatchEvent(new CustomEvent("retraced:audio-change", { detail: next })); }} className={compact ? "grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface/60 text-ink-muted hover:border-line-strong hover:text-ink" : "flex min-h-10 w-full items-center gap-2 rounded-xl border border-line px-2.5 text-left text-[11px] text-ink-muted hover:border-line-strong hover:text-ink"}>
    <Icon className="h-3.5 w-3.5 text-scan" aria-hidden="true" />{compact ? null : <span className="flex-1">Instrument sound</span>}<span className="font-mono text-[8px] uppercase text-ink-faint">{enabled ? "on" : "off"}</span>
  </button>;
}
