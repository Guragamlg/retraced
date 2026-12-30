"use client";

import * as React from "react";
import { useCopy } from "@/components/theme/language-provider";
import type { GrayImage } from "@/lib/imaging";
import { cn } from "@/lib/utils";

type Tile = { row: number; col: number; contrast: number; coherence: number; angle: number; masked: boolean; included: boolean };
const EDGE = 288;
const GRID = 8;

function pixels(gray: GrayImage, size = EDGE) {
  const out = new Uint8ClampedArray(size * size);
  for (let y = 0; y < size; y += 1) {
    const sy = Math.min(gray.height - 1, Math.floor((y / size) * gray.height));
    for (let x = 0; x < size; x += 1) {
      const sx = Math.min(gray.width - 1, Math.floor((x / size) * gray.width));
      out[y * size + x] = gray.data[sy * gray.width + sx] ?? 0;
    }
  }
  return out;
}

function buildTiles(gray: GrayImage, mask: GrayImage | null): Tile[] {
  const image = pixels(gray, EDGE);
  const cell = EDGE / GRID;
  const out: Tile[] = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      const x0 = Math.max(1, Math.floor(col * cell));
      const y0 = Math.max(1, Math.floor(row * cell));
      const x1 = Math.min(EDGE - 1, Math.floor((col + 1) * cell));
      const y1 = Math.min(EDGE - 1, Math.floor((row + 1) * cell));
      let mean = 0;
      let square = 0;
      let count = 0;
      let jxx = 0;
      let jxy = 0;
      let jyy = 0;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const value = image[y * EDGE + x];
          mean += value;
          square += value * value;
          count += 1;
          const i = y * EDGE + x;
          const gx = -image[i - EDGE - 1] - 2 * image[i - 1] - image[i + EDGE - 1] + image[i - EDGE + 1] + 2 * image[i + 1] + image[i + EDGE + 1];
          const gy = -image[i - EDGE - 1] - 2 * image[i - EDGE] - image[i - EDGE + 1] + image[i + EDGE - 1] + 2 * image[i + EDGE] + image[i + EDGE + 1];
          jxx += gx * gx;
          jxy += gx * gy;
          jyy += gy * gy;
        }
      }
      mean /= Math.max(1, count);
      const contrast = Math.sqrt(Math.max(0, square / Math.max(1, count) - mean * mean)) / 127.5;
      const coherence = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / Math.max(1, jxx + jyy);
      let maskedPixels = 0;
      if (mask) {
        for (let y = row; y < row + 1; y += 1) {
          for (let x = col; x < col + 1; x += 1) {
            const mx0 = Math.floor((x / GRID) * mask.width);
            const my0 = Math.floor((y / GRID) * mask.height);
            const mx1 = Math.max(mx0 + 1, Math.floor(((x + 1) / GRID) * mask.width));
            const my1 = Math.max(my0 + 1, Math.floor(((y + 1) / GRID) * mask.height));
            let covered = 0;
            let area = 0;
            for (let my = my0; my < my1; my += 1) for (let mx = mx0; mx < mx1; mx += 1) { if ((mask.data[my * mask.width + mx] ?? 0) > 24) covered += 1; area += 1; }
            maskedPixels = covered / Math.max(1, area);
          }
        }
      }
      const angle = 0.5 * Math.atan2(2 * jxy, jxx - jyy) + Math.PI / 2;
      const masked = maskedPixels > 0.12;
      out.push({ row, col, contrast: Math.min(1, contrast), coherence: Math.min(1, coherence), angle, masked, included: !masked && coherence >= 0.28 && contrast >= 0.1 });
    }
  }
  return out;
}

function paintBase(canvas: HTMLCanvasElement | null, gray: GrayImage | null) {
  if (!canvas) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, EDGE, EDGE);
  if (!gray) return;
  const image = pixels(gray);
  const data = context.createImageData(EDGE, EDGE);
  for (let i = 0; i < image.length; i += 1) {
    const offset = i * 4;
    data.data[offset] = image[i]; data.data[offset + 1] = image[i]; data.data[offset + 2] = image[i]; data.data[offset + 3] = 255;
  }
  context.putImageData(data, 0, 0);
}

export function OpticalXray({ raw, enhanced, mask = null }: { raw: GrayImage | null; enhanced: GrayImage | null; mask?: GrayImage | null }) {
  const { simple } = useCopy();
  const refs = React.useRef<Array<HTMLCanvasElement | null>>([]);
  const tiles = React.useMemo(() => enhanced ? buildTiles(enhanced, mask) : [], [enhanced, mask]);
  const [active, setActive] = React.useState<Tile | null>(null);
  const labels = simple
    ? ["Raw print", "Ridges restored", "Ridge flow", "Tile quality"]
    : ["Raw optical input", "CLAHE restored ridges", "Sobel orientation field", "Occlusion and tile quality"];

  React.useEffect(() => {
    paintBase(refs.current[0] ?? null, raw);
    paintBase(refs.current[1] ?? null, enhanced);
    paintBase(refs.current[2] ?? null, enhanced);
    const orientationCanvas = refs.current[2];
    const orientationContext = orientationCanvas?.getContext("2d");
    if (orientationContext && enhanced) {
      const cell = EDGE / GRID;
      orientationContext.save();
      orientationContext.lineWidth = 1.4;
      for (const tile of tiles) {
        const cx = (tile.col + 0.5) * cell;
        const cy = (tile.row + 0.5) * cell;
        const length = 5 + tile.coherence * 10;
        const dx = Math.cos(tile.angle) * length;
        const dy = Math.sin(tile.angle) * length;
        orientationContext.strokeStyle = `rgba(0,229,255,${0.3 + tile.coherence * 0.65})`;
        orientationContext.beginPath(); orientationContext.moveTo(cx - dx, cy - dy); orientationContext.lineTo(cx + dx, cy + dy); orientationContext.stroke();
        orientationContext.beginPath(); orientationContext.arc(cx, cy, 1.2, 0, Math.PI * 2); orientationContext.fillStyle = "rgba(0,229,255,0.75)"; orientationContext.fill();
      }
      orientationContext.restore();
    }
    paintBase(refs.current[3] ?? null, enhanced);
    const heat = refs.current[3]?.getContext("2d");
    if (heat && enhanced) {
      const cell = EDGE / GRID;
      for (const tile of tiles) {
        heat.fillStyle = tile.masked ? "rgba(239,68,68,0.62)" : tile.included ? "rgba(16,185,129,0.38)" : "rgba(245,158,11,0.42)";
        heat.fillRect(tile.col * cell, tile.row * cell, cell, cell);
        heat.strokeStyle = "rgba(255,255,255,0.28)"; heat.lineWidth = 0.7; heat.strokeRect(tile.col * cell, tile.row * cell, cell, cell);
      }
    }
  }, [raw, enhanced, tiles]);

  const updateTile = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const col = Math.min(GRID - 1, Math.floor(((event.clientX - rect.left) / rect.width) * GRID));
    const row = Math.min(GRID - 1, Math.floor(((event.clientY - rect.top) / rect.height) * GRID));
    setActive(tiles[row * GRID + col] ?? null);
  };
  const moveTileWithKeys = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    const deltas: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const row = active?.row ?? 0;
    const col = active?.col ?? 0;
    const nextRow = Math.max(0, Math.min(GRID - 1, row + delta[1]));
    const nextCol = Math.max(0, Math.min(GRID - 1, col + delta[0]));
    setActive(tiles[nextRow * GRID + nextCol] ?? null);
  };

  return (
    <section className="card-surface top-light mt-4 p-3.5 sm:p-4" aria-labelledby="xray-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="mono-label">{simple ? "Live image views" : "Optical X-Ray, live pipeline"}</p><h2 id="xray-title" className="mt-1 font-display text-[17px] font-medium text-ink">{simple ? "See four steps in the print" : "Four synchronized optical stages"}</h2><p id="xray-help" className="mt-1 text-[11px] text-ink-muted">{simple ? "These views come from the print on this page. Use arrow keys or touch a tile for its local reading." : "Every view is derived from the active capture in this tab. Use arrow keys, hover or tap a tile for its local measurements."}</p></div>
        {!enhanced ? <span className="font-mono text-[9px] text-ink-faint">Load a print to render the pipeline</span> : null}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {labels.map((label, index) => <figure key={label} className="min-w-0 rounded-xl border border-line bg-canvas-deep/35 p-2"><figcaption className="mb-1.5 flex items-center justify-between gap-2"><span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted">0{index + 1} / {label}</span><span className="font-mono text-[8px] text-ink-faint">288 px</span></figcaption><canvas ref={(element) => { refs.current[index] = element; }} width={EDGE} height={EDGE} role="img" tabIndex={enhanced ? 0 : -1} onFocus={() => setActive((current) => current ?? tiles[0] ?? null)} onKeyDown={moveTileWithKeys} onPointerMove={updateTile} onPointerDown={updateTile} aria-describedby="xray-help" aria-label={`${label}. ${simple ? "Use arrow keys or touch to choose a tile." : "Use arrow keys, hover or touch to inspect a tile."}`} className={cn("block aspect-square w-full rounded-md border border-line bg-canvas-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan", enhanced ? "touch-pan-y" : "opacity-40")} /></figure>)}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-line bg-surface/30 px-2.5 py-2 font-mono text-[9px]" aria-live="polite">
        {active ? <><span className="text-ink">Tile {active.row + 1}.{active.col + 1}</span><span className="text-ink-muted">contrast {(active.contrast * 100).toFixed(1)}%</span><span className="text-ink-muted">{simple ? "ridge quality " : "coherence "}{(active.coherence * 100).toFixed(1)}%</span><span className={active.masked ? "text-crit" : active.included ? "text-good" : "text-warn"}>{simple ? active.masked ? "covered" : active.included ? "used" : "weak ridge" : active.masked ? "masked out" : active.included ? "included in score" : "weak ridge, downweighted"}</span></> : <span className="text-ink-faint">{simple ? "Use arrow keys or touch a tile to inspect it." : "Use arrow keys, hover or touch any canvas tile to inspect local contrast, coherence and mask state."}</span>}
        <span className="ml-auto flex gap-2 text-[8px]"><span className="text-good">green, {simple ? "used" : "included"}</span><span className="text-warn">amber, weak</span><span className="text-crit">red, {simple ? "covered" : "masked"}</span></span>
      </div>
    </section>
  );
}
