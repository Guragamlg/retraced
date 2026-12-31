"use client";

import * as React from "react";
import { applyCLAHE, loadImageFromUrl, type GrayImage } from "@/lib/imaging";

const EDGE = 224;
function resizeSample(image: GrayImage): GrayImage {
  const data = new Uint8ClampedArray(EDGE * EDGE);
  for (let y = 0; y < EDGE; y++) for (let x = 0; x < EDGE; x++) {
    const sx = Math.min(image.width - 1, Math.floor(x / EDGE * image.width));
    const sy = Math.min(image.height - 1, Math.floor(y / EDGE * image.height));
    data[y * EDGE + x] = image.data[sy * image.width + sx] ?? 0;
  }
  return { width: EDGE, height: EDGE, data };
}
function damagedCopy(image: GrayImage): GrayImage {
  const data = new Uint8ClampedArray(image.data);
  for (let y = 18; y < image.height - 12; y++) {
    const x = Math.round(image.width * 0.28 + y * 0.32 + Math.sin(y / 9) * 2);
    const pressure = Math.sin(Math.PI * y / image.height);
    const radius = 1 + pressure * 3;
    for (let dx = -4; dx <= 4; dx++) {
      const px = x + dx;
      if (px < 0 || px >= image.width || Math.abs(dx) > radius + 1) continue;
      const index = y * image.width + px;
      const blend = Math.max(0, 0.78 - Math.abs(dx) / (radius + 1)) * pressure;
      data[index] = Math.round((data[index] ?? 0) * (1 - blend) + 18 * blend);
    }
  }
  return { ...image, data };
}
function paintGray(canvas: HTMLCanvasElement | null, image: GrayImage | null) {
  if (!canvas || !image) return;
  const context = canvas.getContext("2d"); if (!context) return;
  canvas.width = image.width; canvas.height = image.height;
  const rgba = context.createImageData(image.width, image.height);
  for (let i = 0; i < image.data.length; i++) { const p = i * 4; const value = image.data[i] ?? 0; rgba.data[p] = value; rgba.data[p + 1] = value; rgba.data[p + 2] = value; rgba.data[p + 3] = 255; }
  context.putImageData(rgba, 0, 0);
}

/** An additive optical comparison inset mounted over the restored SVG hero print. */
export function InteractiveOpticalPrint() {
  const [base, setBase] = React.useState<GrayImage | null>(null);
  const [pen, setPen] = React.useState(false);
  const [beam, setBeam] = React.useState(54);
  const [loading, setLoading] = React.useState(true);
  const rawCanvas = React.useRef<HTMLCanvasElement>(null);
  const enhancedCanvas = React.useRef<HTMLCanvasElement>(null);
  const viewport = React.useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = React.useState(false);
  React.useEffect(() => {
    let live = true;
    void loadImageFromUrl("/samples/sample-06.jpg", "interactive hero sample").then(({ gray }) => { if (live) { setBase(resizeSample(gray)); setLoading(false); } }).catch(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);
  const input = React.useMemo(() => base ? (pen ? damagedCopy(base) : base) : null, [base, pen]);
  const enhanced = React.useMemo(() => input ? applyCLAHE(input, 2, 8).image : null, [input]);
  React.useEffect(() => { paintGray(rawCanvas.current, input); paintGray(enhancedCanvas.current, enhanced); }, [input, enhanced]);
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging && event.type !== "pointerdown") return;
    const rect = event.currentTarget.getBoundingClientRect();
    setBeam(Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100)));
  };
  return <div className="interactive-optical-inset card-surface optical-reticle p-1.5 sm:p-2">
    <div className="mb-1 flex items-center justify-between gap-1 font-mono text-[7px] uppercase tracking-[0.08em] text-ink-faint"><span>CLAHE / live</span><span>256²</span></div>
    <div ref={viewport} onPointerDown={(event) => { setDragging(true); viewport.current?.setPointerCapture(event.pointerId); move(event); }} onPointerMove={move} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} className="relative aspect-square touch-none overflow-hidden rounded-md border border-line bg-canvas-deep cursor-ew-resize" aria-label="Drag the optical scanline to compare raw and CLAHE pixels">
      <canvas ref={rawCanvas} width={EDGE} height={EDGE} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <canvas ref={enhancedCanvas} width={EDGE} height={EDGE} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - beam}% 0 0)` }} aria-hidden="true" />
      <span className="pointer-events-none absolute inset-y-0 z-10 w-px bg-scan shadow-[0_0_8px_var(--scan)]" style={{ left: `${beam}%` }} />
      {loading ? <span className="absolute inset-0 grid place-items-center bg-canvas/70 font-mono text-[7px] text-ink-faint">Loading sample</span> : null}
    </div>
    <div className="mt-1 flex items-center justify-between gap-1"><button type="button" onClick={() => setPen((value) => !value)} className="min-h-9 rounded-full border border-line px-2 font-mono text-[7px] uppercase text-ink-muted hover:border-scan/50 hover:text-ink" aria-pressed={pen}>{pen ? "Remove pen" : "Simulate pen damage"}</button><label className="sr-only">Optical scanline position<input type="range" min="0" max="100" value={beam} onChange={(event) => setBeam(Number(event.target.value))} /></label><span className="font-mono text-[7px] uppercase text-scan">local pixels</span></div>
  </div>;
}
