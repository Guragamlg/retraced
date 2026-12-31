"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, Check, Fingerprint, Play, ShieldCheck, Sparkles } from "lucide-react";
import { useCopy } from "@/components/theme/language-provider";
import { loadImageFromUrl, applyCLAHE, type GrayImage } from "@/lib/imaging";
import { describeRidgePattern } from "@/lib/vault/descriptor";
import { Button } from "@/components/ui/button";
import { GuidedTour } from "@/components/landing/guided-tour";

const EDGE = 256;
function resize(image: GrayImage): GrayImage {
  const data = new Uint8ClampedArray(EDGE * EDGE);
  for (let y = 0; y < EDGE; y += 1) {
    const sy = Math.min(image.height - 1, Math.floor((y / EDGE) * image.height));
    for (let x = 0; x < EDGE; x += 1) {
      const sx = Math.min(image.width - 1, Math.floor((x / EDGE) * image.width));
      data[y * EDGE + x] = image.data[sy * image.width + sx] ?? 0;
    }
  }
  return { width: EDGE, height: EDGE, data };
}
function paint(canvas: HTMLCanvasElement | null, image: GrayImage | null) {
  if (!canvas) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, EDGE, EDGE);
  if (!image) return;
  const data = context.createImageData(EDGE, EDGE);
  for (let i = 0; i < image.data.length; i += 1) {
    const offset = i * 4;
    const value = image.data[i];
    data.data[offset] = value; data.data[offset + 1] = value; data.data[offset + 2] = value; data.data[offset + 3] = 255;
  }
  context.putImageData(data, 0, 0);
}
function contrast(image: GrayImage) {
  let mean = 0;
  for (const value of image.data) mean += value;
  mean /= image.data.length;
  let variance = 0;
  for (const value of image.data) variance += (value - mean) ** 2;
  return Math.sqrt(variance / image.data.length);
}
function simulatePen(image: GrayImage): GrayImage {
  const data = new Uint8ClampedArray(image.data);
  for (let y = 42; y < image.height - 28; y += 1) {
    const x = Math.round(68 + 0.34 * y + Math.sin(y / 11) * 3);
    for (let offset = -4; offset <= 4; offset += 1) {
      const px = x + offset;
      if (px >= 0 && px < image.width) data[y * image.width + px] = 22;
    }
  }
  return { ...image, data };
}

export function InteractiveHero() {
  const { simple } = useCopy();
  const [base, setBase] = React.useState<GrayImage | null>(null);
  const [enhanced, setEnhanced] = React.useState<GrayImage | null>(null);
  const [damaged, setDamaged] = React.useState(false);
  const [sweep, setSweep] = React.useState(53);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [tourOpen, setTourOpen] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const rawRef = React.useRef<HTMLCanvasElement>(null);
  const enhancedRef = React.useRef<HTMLCanvasElement>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let alive = true;
    void loadImageFromUrl("/samples/sample-06.jpg", "hero sample").then(({ gray }) => {
      if (!alive) return;
      const image = resize(gray);
      setBase(image);
      setEnhanced(applyCLAHE(image, 2, 8).image);
      setLoading(false);
    }).catch((caught: unknown) => {
      if (!alive) return;
      setError(caught instanceof Error ? caught.message : "Sample image did not load.");
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  React.useEffect(() => {
    if (!base) return;
    const current = damaged ? simulatePen(base) : base;
    setEnhanced(applyCLAHE(current, 2, 8).image);
  }, [base, damaged]);

  React.useEffect(() => {
    paint(rawRef.current, damaged && base ? simulatePen(base) : base);
    paint(enhancedRef.current, enhanced);
  }, [base, enhanced, damaged]);

  React.useEffect(() => {
    const listener = () => setTourOpen(true);
    window.addEventListener("retraced:start-tour", listener);
    try {
      if (window.sessionStorage.getItem("retraced-tour-pending") === "1") {
        window.sessionStorage.removeItem("retraced-tour-pending");
        setTourOpen(true);
      }
    } catch { /* Tour also has a direct button in this hero. */ }
    return () => window.removeEventListener("retraced:start-tour", listener);
  }, []);

  const current = React.useMemo(() => base && damaged ? simulatePen(base) : base, [base, damaged]);
  const originalContrast = current ? contrast(current) : 0;
  const recoveredContrast = enhanced ? contrast(enhanced) : 0;
  const gain = originalContrast > 0 ? recoveredContrast / originalContrast : 0;
  const tiles = React.useMemo(() => enhanced ? describeRidgePattern(enhanced).tiles : [], [enhanced]);
  const coherence = tiles.length ? tiles.reduce((sum, tile) => sum + tile.coherence, 0) / tiles.length : 0;

  const sweepFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging && event.type !== "pointerdown") return;
    const rect = event.currentTarget.getBoundingClientRect();
    setSweep(Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)));
  };

  return (
    <>
      <section id="hero-tour" className="relative overflow-hidden border-b border-line bg-canvas architectural-grid">
        <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-7 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12 lg:py-16">
          <div className="relative z-10 max-w-xl">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-7 items-center gap-2 rounded-full border border-scan/30 bg-scan/10 px-2.5 font-mono text-[9px] uppercase tracking-[0.13em] text-scan"><span className="h-1.5 w-1.5 rounded-full bg-scan" />GEMS Millennium School · Sharjah</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">Edge Biometrics Lab / 03.0</span>
            </div>
            <h1 className="max-w-2xl font-display text-[clamp(2.65rem,6.5vw,5.2rem)] font-medium leading-[0.93] tracking-[-0.065em] text-ink">{simple ? <>A fingerprint reader that <span className="calligraphy text-[1.06em]">keeps it local.</span></> : <>Restore the ridge.<br /><span className="calligraphy text-[1.06em]">Keep it local.</span></>}</h1>
            <p className="mt-5 max-w-lg text-[14px] leading-relaxed text-ink-muted sm:text-[15px]">{simple ? "Retraced helps a browser read worn and marked prints. The scan stays on this device." : "A local-first fingerprint lab. CLAHE restoration and ONNX inference run in the browser, while encrypted templates stay under the operator's key."}</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button asChild size="lg" variant="scan" className="sweep min-h-12 px-5"><Link href="/studio?mode=live-test"><Play className="h-4 w-4" />Launch Live Test<ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline" className="sweep min-h-12 px-5"><Link href="/lab">Explore Forensic Lab<ArrowDownRight className="h-4 w-4" /></Link></Button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
              <span>9.33 MB model</span><span className="text-line-strong">/</span><span>~8.1 ms reference CPU</span><span className="text-line-strong">/</span><span>AES-256-GCM</span><span className="text-line-strong">/</span><span>0 raw bytes sent</span>
            </div>
            <p className="mt-2 text-[9px] text-ink-faint">Latency is a project reference figure. Actual device time is available from the local benchmark.</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => setTourOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted transition-colors hover:border-scan/50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"><Sparkles className="h-3.5 w-3.5 text-scan" />Take 60s Tour</button>
              <Link href="/brief" className="inline-flex min-h-11 items-center gap-2 px-2 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint hover:text-ink"><ShieldCheck className="h-3.5 w-3.5" />Judge brief</Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[720px]">
            <div className="absolute -right-3 -top-3 z-10 flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint"><span className="h-1.5 w-1.5 rounded-full bg-good" />Browser-local optical demo</div>
            <div className="card-surface optical-reticle overflow-hidden p-2.5 shadow-[var(--shadow-ambient)] sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-line px-1 pb-2 font-mono text-[8px] uppercase tracking-[0.12em] text-ink-faint"><span>Finger 01 / Optical capture</span><span>256 × 256 / Gray</span></div>
              <div ref={viewportRef} onPointerDown={(event) => { setDragging(true); viewportRef.current?.setPointerCapture(event.pointerId); sweepFromPointer(event); }} onPointerMove={sweepFromPointer} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} className="relative aspect-square overflow-hidden rounded-lg border border-line bg-canvas-deep touch-none cursor-ew-resize" aria-label="Interactive fingerprint restoration viewport. Drag the optical beam to compare raw and CLAHE-restored pixels.">
                <canvas ref={rawRef} width={EDGE} height={EDGE} className="absolute inset-0 h-full w-full" aria-hidden="true" />
                <canvas ref={enhancedRef} width={EDGE} height={EDGE} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - sweep}% 0 0)` }} aria-hidden="true" />
                <div className="pointer-events-none absolute inset-y-0 z-[2] w-px bg-scan shadow-[0_0_18px_3px_var(--scan)]" style={{ left: `${sweep}%` }}><span className="absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-scan/60 bg-canvas/80 text-scan"><Fingerprint className="h-4 w-4" /></span></div>
                <span className="pointer-events-none absolute left-3 top-3 rounded border border-line bg-canvas/90 px-2 py-1 font-mono text-[8px] uppercase text-ink-faint">raw input</span>
                <span className="pointer-events-none absolute bottom-3 right-3 rounded border border-scan/35 bg-canvas/90 px-2 py-1 font-mono text-[8px] uppercase text-scan">real CLAHE output</span>
                {loading ? <div className="absolute inset-0 grid place-items-center bg-canvas/70 font-mono text-[9px] text-ink-muted">Loading bundled sample...</div> : null}
                {error ? <div className="absolute inset-0 grid place-items-center bg-canvas/90 p-5 text-center font-mono text-[10px] text-warn" role="alert">{error}</div> : null}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                <Readout label="Ridge continuity" value={`${(coherence * 100).toFixed(1)}%`} note="descriptor coherence" />
                <Readout label="Contrast gain" value={`${gain.toFixed(2)}×`} note="standard deviation ratio" />
                <Readout label="Local inference" value="Not run" note="not measured in hero" />
                <Readout label="Mode" value={damaged ? "Pen stress" : "Clean base"} note="sample-based demo" />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                <button type="button" onClick={() => setDamaged((value) => !value)} disabled={!base} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-seal/35 bg-seal/10 px-3 font-mono text-[9px] uppercase tracking-[0.08em] text-ink hover:border-seal/60 disabled:opacity-50"><Sparkles className="h-3.5 w-3.5 text-seal" />{damaged ? "Remove pen damage" : "Simulate Pen Damage"}</button>
                <label className="flex min-h-11 min-w-[200px] flex-1 items-center gap-2 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint sm:max-w-[330px]">Beam position<input type="range" min="0" max="100" value={sweep} onChange={(event) => setSweep(Number(event.target.value))} aria-label="Optical scanline position" className="min-w-0 flex-1 accent-scan" /></label>
                <Link href="/lab" className="inline-flex min-h-11 items-center gap-1 px-2 font-mono text-[8px] uppercase tracking-[0.08em] text-scan hover:text-ink">Open lab <ArrowRight className="h-3 w-3" /></Link>
              </div>
              <p className="mt-1 font-mono text-[8px] text-ink-faint">Bundled sample. Pen stroke is synthetic. CLAHE, contrast, and ridge descriptor are computed in this tab. No classifier inference is claimed here.</p>
            </div>
            <div className="pointer-events-none absolute -bottom-5 -left-5 hidden rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-muted shadow-md sm:flex"><Check className="mr-1.5 h-3.5 w-3.5 text-good" />No pixels leave this tab</div>
          </div>
        </div>
      </section>
      <GuidedTour open={tourOpen} onOpenChange={setTourOpen} />
    </>
  );
}

function Readout({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="min-w-0 rounded-md border border-line bg-surface/55 px-2 py-1.5"><p className="truncate font-mono text-[7px] uppercase tracking-[0.08em] text-ink-faint">{label}</p><p className="mt-0.5 truncate font-mono text-[12px] tabular text-ink">{value}</p><p className="truncate text-[7px] text-ink-faint">{note}</p></div>;
}
