"use client";

import * as React from "react";
import { Aperture, ZoomIn } from "lucide-react";
import type { GrayImage } from "@/lib/imaging";
import { grayHistogram } from "@/lib/histogram";

function imageToCanvas(image: GrayImage, canvas: HTMLCanvasElement) {
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) return;
  const pixels = context.createImageData(image.width, image.height);
  for (let index = 0; index < image.data.length; index += 1) {
    const offset = index * 4;
    const value = image.data[index] ?? 0;
    pixels.data[offset] = value;
    pixels.data[offset + 1] = value;
    pixels.data[offset + 2] = value;
    pixels.data[offset + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
}

function localCoherence(image: GrayImage, cx: number, cy: number) {
  let xx = 0; let yy = 0; let xy = 0; let count = 0;
  for (let y = Math.max(1, cy - 5); y <= Math.min(image.height - 2, cy + 5); y++) {
    for (let x = Math.max(1, cx - 5); x <= Math.min(image.width - 2, cx + 5); x++) {
      const gx = (image.data[y * image.width + x + 1] ?? 0) - (image.data[y * image.width + x - 1] ?? 0);
      const gy = (image.data[(y + 1) * image.width + x] ?? 0) - (image.data[(y - 1) * image.width + x] ?? 0);
      xx += gx * gx; yy += gy * gy; xy += gx * gy; count += 1;
    }
  }
  const energy = xx + yy;
  return count && energy ? Math.sqrt((xx - yy) ** 2 + 4 * xy * xy) / energy : 0;
}

export function OpticalInspection({ raw, enhanced }: { raw: GrayImage | null; enhanced: GrayImage | null }) {
  const [loupe, setLoupe] = React.useState(false);
  const [point, setPoint] = React.useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const rawStats = React.useMemo(() => raw ? grayHistogram(raw, 64) : null, [raw]);
  const enhancedStats = React.useMemo(() => enhanced ? grayHistogram(enhanced, 64) : null, [enhanced]);
  const displayRef = React.useRef<HTMLCanvasElement>(null);
  const lensRef = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = displayRef.current;
    if (canvas && enhanced) imageToCanvas(enhanced, canvas);
  }, [enhanced]);
  React.useEffect(() => {
    const source = displayRef.current;
    const lens = lensRef.current;
    if (!source || !lens || !point || !loupe) return;
    const context = lens.getContext("2d");
    if (!context) return;
    lens.width = 132; lens.height = 132;
    context.imageSmoothingEnabled = false;
    const span = 44;
    const sx = Math.max(0, Math.min(source.width - span, point.x - span / 2));
    const sy = Math.max(0, Math.min(source.height - span, point.y - span / 2));
    context.clearRect(0, 0, 132, 132);
    context.drawImage(source, sx, sy, span, span, 0, 0, 132, 132);
  }, [point, loupe, enhanced]);
  const updatePoint = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging && event.type !== "pointerdown") return;
    if (!enhanced) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(enhanced.width - 1, Math.round((event.clientX - rect.left) / rect.width * enhanced.width)));
    const y = Math.max(0, Math.min(enhanced.height - 1, Math.round((event.clientY - rect.top) / rect.height * enhanced.height)));
    setPoint({ x, y });
  };
  const currentPixel = point && enhanced ? enhanced.data[point.y * enhanced.width + point.x] ?? 0 : null;
  const gain = rawStats && enhancedStats && rawStats.deviation ? enhancedStats.deviation / rawStats.deviation : 0;
  const maximum = Math.max(1, ...(rawStats?.bins ?? []), ...(enhancedStats?.bins ?? []));
  return <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(240px,0.76fr)]">
    <section className="card-surface optical-reticle p-3" aria-label="Real grayscale histogram">
      <div className="flex items-center justify-between gap-2"><div><p className="mono-label">Pixel distribution / 64 bins</p><p className="mt-1 text-[9px] text-ink-faint">Computed from the current grayscale buffers.</p></div><Aperture className="h-4 w-4 text-scan" aria-hidden="true" /></div>
      <svg viewBox="0 0 256 76" role="img" aria-label="Before and after CLAHE grayscale histogram from 0 to 255" className="mt-2 h-20 w-full overflow-visible">
        <path d="M0 68H256M0 36H256M0 4H256" stroke="var(--line)" strokeWidth="0.6" />
        {rawStats?.bins.map((value, index) => <rect key={`raw-${index}`} x={index * 4} y={68 - value / maximum * 62} width="2.8" height={value / maximum * 62} fill="var(--ink-faint)" opacity="0.54" />)}
        {enhancedStats?.bins.map((value, index) => <rect key={`enh-${index}`} x={index * 4 + 1} y={68 - value / maximum * 62} width="1.5" height={value / maximum * 62} fill="var(--scan)" opacity="0.9" />)}
        <text x="0" y="75" fill="var(--ink-faint)" fontSize="5">0</text><text x="120" y="75" fill="var(--ink-faint)" fontSize="5">128</text><text x="244" y="75" fill="var(--ink-faint)" fontSize="5">255</text>
      </svg>
      <div className="mt-1 grid grid-cols-2 gap-2 font-mono text-[8px] uppercase"><p className="text-ink-faint">Before / after <span className="text-ink">{rawStats && enhancedStats ? `${rawStats.spread} / ${enhancedStats.spread}` : "n/a"}</span></p><p className="text-ink-faint">Mean contrast gain <span className="text-scan">{rawStats && enhancedStats ? `${gain.toFixed(2)}x` : "n/a"}</span></p></div>
      <div className="mt-2 flex gap-3 font-mono text-[8px] uppercase text-ink-faint"><span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-ink-faint" />before</span><span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-scan" />after CLAHE</span></div>
    </section>
    <section className="card-surface p-3" aria-label="Three times optical loupe">
      <div className="flex items-center justify-between gap-2"><div><p className="mono-label">3x Optical Loupe</p><p className="mt-1 text-[9px] text-ink-faint">Nearest pixel view from the enhanced buffer.</p></div><button type="button" aria-pressed={loupe} onClick={() => setLoupe((value) => !value)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-2.5 font-mono text-[8px] uppercase text-ink-muted hover:border-scan/50 hover:text-ink"><ZoomIn className="h-3.5 w-3.5" />{loupe ? "Loupe on" : "Open loupe"}</button></div>
      <div onPointerDown={(event) => { setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); updatePoint(event); }} onPointerMove={updatePoint} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} className={`relative mt-2 aspect-[16/7] touch-none overflow-hidden rounded-lg border border-line bg-canvas-deep ${loupe ? "cursor-crosshair" : ""}`} aria-label="Move or drag over the enhanced image to inspect actual pixel values">
        <canvas ref={displayRef} className="h-full w-full object-contain" aria-hidden="true" />
        {loupe && point ? <div className="absolute z-10 h-[132px] w-[132px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border border-scan/60 bg-surface shadow-[0_0_0_3px_var(--glass-edge)]" style={{ left: `${point.x / (enhanced?.width ?? 1) * 100}%`, top: `${point.y / (enhanced?.height ?? 1) * 100}%` }}><canvas ref={lensRef} className="h-full w-full" aria-hidden="true" /><span className="pointer-events-none absolute inset-0 rounded-full border border-white/30" /></div> : null}
        {!enhanced ? <div className="absolute inset-0 grid place-items-center font-mono text-[9px] uppercase text-ink-faint">Load a print to inspect</div> : null}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[8px] uppercase text-ink-faint"><span>x/y <b className="text-ink tabular-nums">{point ? `${point.x}, ${point.y}` : "--"}</b></span><span>luminance <b className="text-ink tabular-nums">{currentPixel ?? "--"}</b></span><span>ridge axis <b className="text-scan tabular-nums">{point && enhanced ? `${(localCoherence(enhanced, point.x, point.y) * 100).toFixed(0)}%` : "--"}</b></span></div>
    </section>
  </div>;
}
