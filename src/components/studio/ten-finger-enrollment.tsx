"use client";

import * as React from "react";
import { Download, Fingerprint, LockKeyhole, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GrayImage } from "@/lib/imaging";
import { describeRidgePattern } from "@/lib/vault/descriptor";
import { getVaultKey, sealJson } from "@/lib/vault/crypto";

const FINGERS = ["Left thumb", "Left index", "Left middle", "Left ring", "Left little", "Right thumb", "Right index", "Right middle", "Right ring", "Right little"] as const;
type Slot = { capturedAt: string; width: number; height: number; descriptor: ReturnType<typeof describeRidgePattern> };
function jsonSafe(slot: Slot) { return { ...slot, descriptor: { ...slot.descriptor, tiles: slot.descriptor.tiles.map((tile) => ({ ...tile, patch: Array.from(tile.patch) })) } }; }
export function TenFingerEnrollment({ gray, sourceLabel }: { gray: GrayImage | null; sourceLabel: string }) {
  const [selected, setSelected] = React.useState<number | null>(null);
  const [slots, setSlots] = React.useState<Record<number, Slot>>({});
  const [notice, setNotice] = React.useState("");
  function capture() {
    if (!gray || selected === null) return;
    const descriptor = describeRidgePattern(gray);
    setSlots((current) => ({ ...current, [selected]: { capturedAt: new Date().toISOString(), width: gray.width, height: gray.height, descriptor } }));
    setNotice(`${FINGERS[selected]} captured in this session.`);
    setSelected(null);
  }
  async function exportEncrypted() {
    const key = await getVaultKey();
    if (!key) { setNotice("Open the local vault first. No unencrypted export was created."); return; }
    const payload = { format: "retraced-ten-finger-session-v1", createdAt: new Date().toISOString(), slots: Object.fromEntries(Object.entries(slots).map(([index, slot]) => [FINGERS[Number(index)], jsonSafe(slot)])) };
    const sealed = await sealJson(key, payload);
    const blob = new Blob([JSON.stringify({ format: "retraced-encrypted-enrollment-v1", ...sealed }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "retraced-enrollment.enc.json"; anchor.click(); URL.revokeObjectURL(url);
    setNotice("Encrypted session package downloaded with the current local vault key.");
  }
  return <section className="card-surface p-4 sm:p-5" aria-labelledby="ten-finger-title"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mono-label">Guided enrollment · ten positions</p><h2 id="ten-finger-title" className="mt-1 font-display text-xl text-ink">Ten-finger workbench</h2><p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-ink-muted">Select a slot, place that finger on the USB reader or load a file, then capture the current local descriptor. Samples stay in memory until you reset or leave.</p></div><span className="rounded-full border border-line px-2.5 py-1 font-mono text-[8px] uppercase text-ink-faint">{Object.keys(slots).length} / 10 captured</span></div>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{FINGERS.map((finger, index) => { const captured = Boolean(slots[index]); return <button key={finger} type="button" onClick={() => setSelected(selected === index ? null : index)} aria-pressed={selected === index} className={`flex min-h-14 items-center gap-2 rounded-lg border px-2.5 text-left ${selected === index ? "border-scan/50 bg-scan/10" : captured ? "border-good/35 bg-good/5" : "border-line bg-surface/35"}`}><Fingerprint className={`h-4 w-4 shrink-0 ${captured ? "text-good" : "text-ink-faint"}`} /><span className="min-w-0"><span className="block truncate text-[10px] text-ink">{finger}</span><span className="font-mono text-[8px] uppercase text-ink-faint">{captured ? "descriptor saved" : selected === index ? "selected" : "waiting"}</span></span></button>; })}</div>
    <div className="mt-3 flex flex-wrap items-center gap-2"><Button variant="scan" className="min-h-11" disabled={!gray || selected === null} onClick={capture}>Capture selected finger</Button><Button variant="outline" className="min-h-11" disabled={!Object.keys(slots).length} onClick={() => void exportEncrypted()}><LockKeyhole className="h-3.5 w-3.5" />Export encrypted package</Button><Button variant="subtle" className="min-h-11" onClick={() => { setSlots({}); setSelected(null); setNotice("Session cleared."); }}><RotateCcw className="h-3.5 w-3.5" />Clear session</Button><span className="text-[9px] text-ink-faint">Current source: {gray ? sourceLabel : "none loaded"}</span></div>
    {notice ? <p className="mt-2 text-[10px] text-scan" aria-live="polite">{notice}</p> : null}<p className="mt-2 text-[9px] leading-relaxed text-ink-faint">This session tool does not replace the account vault's subject enrollment workflow. Encrypted export requires an unlocked local vault key. No camera capture is used.</p>
  </section>;
}
