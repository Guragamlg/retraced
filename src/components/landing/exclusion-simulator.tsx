"use client";

import * as React from "react";
import { Hand, HeartPulse, Pipette, ShieldCheck, Waves } from "lucide-react";
import { loadImageFromUrl, applyCLAHE, type GrayImage } from "@/lib/imaging";
import { compareAligned, describeRidgePattern } from "@/lib/vault/descriptor";
import { useCopy } from "@/components/theme/language-provider";

const PEOPLE = [
  { id: "worn", title: "Manual laborer", subtitle: "Worn ridges", icon: Hand },
  { id: "dry", title: "Senior citizen", subtitle: "Dry, aged skin", icon: Waves },
  { id: "sanitizer", title: "Healthcare worker", subtitle: "Frequent sanitizer", icon: HeartPulse },
  { id: "ink", title: "Student / field worker", subtitle: "Ink and scratches", icon: Pipette },
] as const;
type Persona = (typeof PEOPLE)[number]["id"];
const SIZE = 224;
function resize(gray: GrayImage): GrayImage {
  const data = new Uint8ClampedArray(SIZE * SIZE);
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    data[y * SIZE + x] = gray.data[Math.min(gray.height - 1, Math.floor(y / SIZE * gray.height)) * gray.width + Math.min(gray.width - 1, Math.floor(x / SIZE * gray.width))] ?? 0;
  }
  return { width: SIZE, height: SIZE, data };
}
function damage(gray: GrayImage, kind: Persona): GrayImage {
  const data = new Uint8ClampedArray(gray.data);
  if (kind === "worn") {
    for (let y = 0; y < gray.height; y += 1) for (let x = 0; x < gray.width; x += 1) {
      const index = y * gray.width + x;
      const fade = 0.42 + 0.34 * Math.sin(x / 34) * Math.cos(y / 47);
      data[index] = Math.max(0, Math.min(255, 128 + (gray.data[index] - 128) * fade));
    }
  } else if (kind === "dry") {
    for (let y = 10; y < gray.height - 8; y += 1) for (const rail of [48, 104, 166]) {
      const x = rail + Math.round(Math.sin(y / 13 + rail) * 8);
      for (let width = -1; width <= 1; width += 1) if (x + width >= 0 && x + width < gray.width) data[y * gray.width + x + width] = 230;
    }
  } else if (kind === "sanitizer") {
    const source = new Uint8Array(gray.data);
    for (let y = 1; y < gray.height - 1; y += 1) for (let x = 1; x < gray.width - 1; x += 1) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) sum += source[(y + dy) * gray.width + x + dx];
      data[y * gray.width + x] = Math.round((sum / 9 - 128) * 0.68 + 128);
    }
  } else {
    for (let y = 28; y < 198; y += 1) {
      const x = Math.round(46 + y * 0.48 + Math.sin(y / 8) * 4);
      for (let w = -3; w <= 3; w += 1) if (x + w >= 0 && x + w < gray.width) data[y * gray.width + x + w] = 18;
    }
  }
  return { ...gray, data };
}
function draw(canvas: HTMLCanvasElement | null, gray: GrayImage | null) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  context.clearRect(0, 0, SIZE, SIZE);
  if (!gray) return;
  const image = context.createImageData(SIZE, SIZE);
  for (let i = 0; i < gray.data.length; i += 1) { const offset = i * 4; const value = gray.data[i]; image.data[offset] = value; image.data[offset + 1] = value; image.data[offset + 2] = value; image.data[offset + 3] = 255; }
  context.putImageData(image, 0, 0);
}
function coherence(gray: GrayImage) {
  const tiles = describeRidgePattern(gray).tiles;
  return tiles.reduce((sum, tile) => sum + tile.coherence, 0) / Math.max(1, tiles.length);
}

export function ExclusionSimulator() {
  const { simple } = useCopy();
  const [persona, setPersona] = React.useState<Persona>("worn");
  const [base, setBase] = React.useState<GrayImage | null>(null);
  const [enhanced, setEnhanced] = React.useState<GrayImage | null>(null);
  const [raw, setRaw] = React.useState<GrayImage | null>(null);
  const [error, setError] = React.useState("");
  const rawRef = React.useRef<HTMLCanvasElement>(null);
  const enhancedRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    let live = true;
    void loadImageFromUrl("/samples/sample-06.jpg", "persona stress sample").then(({ gray }) => { if (live) setBase(resize(gray)); }).catch((cause: unknown) => { if (live) setError(cause instanceof Error ? cause.message : "Sample unavailable."); });
    return () => { live = false; };
  }, []);

  React.useEffect(() => {
    if (!base) return;
    const stressed = damage(base, persona);
    setRaw(stressed);
    setEnhanced(applyCLAHE(stressed, 2, 8).image);
  }, [base, persona]);

  React.useEffect(() => { draw(rawRef.current, raw); draw(enhancedRef.current, enhanced); }, [raw, enhanced]);

  const reference = React.useMemo(() => base ? describeRidgePattern(applyCLAHE(base, 2, 8).image) : null, [base]);
  const rawQuality = React.useMemo(() => raw ? coherence(raw) : 0, [raw]);
  const restored = React.useMemo(() => enhanced ? describeRidgePattern(enhanced) : null, [enhanced]);
  const recoveredQuality = restored ? restored.tiles.reduce((sum, tile) => sum + tile.coherence, 0) / Math.max(1, restored.tiles.length) : 0;
  const sameFingerScore = reference && restored ? compareAligned(restored, reference).score : 0;
  const selected = PEOPLE.find((item) => item.id === persona) ?? PEOPLE[0];

  return <section id="exclusion-tour" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
    <div className="grid gap-7 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
      <div><p className="mono-label flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-scan" />SDG 10 / Access by design</p><h2 className="mt-3 max-w-xl font-display text-[clamp(2rem,4.4vw,3.5rem)] font-medium leading-[0.98] tracking-[-0.055em] text-ink">Who gets locked out by a worn ridge?</h2><p className="mt-3 max-w-lg text-[13px] leading-relaxed text-ink-muted">{simple ? "Choose a print problem. See the image before and after local cleanup." : "Choose a controlled stress preset and inspect the raw image beside the real local CLAHE output. This demonstrates image behavior, not demographic performance or any specific conventional reader."}</p><p className="mt-3 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-faint">SDG 10.2 and 10.3 intent · inclusion, equal opportunity</p></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PEOPLE.map((item) => { const Icon = item.icon; const active = persona === item.id; return <button key={item.id} type="button" aria-pressed={active} onClick={() => setPersona(item.id)} className={`min-h-20 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan ${active ? "border-scan/55 bg-scan/10" : "border-line bg-surface/50 hover:border-line-strong"}`}><Icon className={`h-4 w-4 ${active ? "text-scan" : "text-ink-faint"}`} /><span className="mt-2 block text-[11px] font-medium leading-tight text-ink">{item.title}</span><span className="mt-1 block text-[9px] text-ink-faint">{item.subtitle}</span></button>; })}
      </div>
    </div>
    <div className="mt-6 grid overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-[1fr_0.85fr]">
      <div className="p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-faint">Selected condition</p><h3 className="mt-1 font-display text-[17px] font-medium text-ink">{selected.title}<span className="ml-2 text-ink-faint">/ {selected.subtitle}</span></h3></div><span className="rounded-full border border-warn/35 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-warn">controlled sample stress</span></div>
        <div className="grid grid-cols-2 gap-2">
          <figure className="min-w-0"><figcaption className="mb-1 flex justify-between font-mono text-[8px] uppercase text-ink-faint"><span>stressed optical input</span><span>in tab</span></figcaption><canvas ref={rawRef} width={SIZE} height={SIZE} aria-label={`Synthetic ${selected.subtitle} stress sample, local only`} className="aspect-square w-full rounded-lg border border-line bg-canvas-deep" /></figure>
          <figure className="min-w-0"><figcaption className="mb-1 flex justify-between font-mono text-[8px] uppercase text-scan"><span>CLAHE recovery</span><span>real output</span></figcaption><canvas ref={enhancedRef} width={SIZE} height={SIZE} aria-label="Real CLAHE enhanced output for selected stress sample" className="aspect-square w-full rounded-lg border border-scan/25 bg-canvas-deep" /></figure>
        </div>
        {error ? <p role="alert" className="mt-2 text-[10px] text-warn">{error}</p> : null}
        <p className="mt-2 text-[9px] text-ink-faint">One bundled print with a synthetic stress overlay. It is not a human study, a reader benchmark, or a claim about a demographic group.</p>
      </div>
      <div className="border-t border-line bg-canvas-deep/35 p-3 sm:p-5 lg:border-l lg:border-t-0">
        <p className="mono-label">On-device readout</p>
        <div className="mt-3 grid grid-cols-2 gap-2"><Measure label={simple ? "Ridge detail" : "Raw ridge coherence"} value={`${(rawQuality * 100).toFixed(1)}%`} /><Measure label={simple ? "Ridge flow after cleanup" : "Restored coherence"} value={`${(recoveredQuality * 100).toFixed(1)}%`} /><Measure label={simple ? "Match score" : "Descriptor agreement"} value={`${(sameFingerScore * 100).toFixed(1)}%`} /><Measure label="Raw pixels uploaded" value="0" /></div>
        <div className="mt-3 rounded-xl border border-line bg-surface p-3"><div className="flex items-center justify-between gap-2"><span className="font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">Local matcher comparison</span><span className={`font-mono text-[9px] ${sameFingerScore >= 0.8 ? "text-good" : "text-warn"}`}>{sameFingerScore >= 0.8 ? "reference clears 0.80" : "below 0.80 reference"}</span></div><div className="mt-2 h-2 overflow-hidden rounded bg-line"><div className="h-full rounded bg-scan transition-[width] duration-500" style={{ width: `${sameFingerScore * 100}%` }} /></div><p className="mt-2 text-[9px] leading-relaxed text-ink-faint">Project matcher descriptor score against the clean bundled reference. The threshold is the matcher threshold, not a universal optical reader pass/fail.</p></div>
      </div>
    </div>
  </section>;
}
function Measure({ label, value }: { label: string; value: string }) { return <div className="rounded-lg border border-line bg-surface p-2.5"><p className="font-mono text-[7px] uppercase tracking-[0.08em] text-ink-faint">{label}</p><p className="mt-1 font-mono text-[14px] tabular text-ink">{value}</p></div>; }
