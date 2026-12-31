"use client";

import * as React from "react";
import { Activity, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GrayImage } from "@/lib/imaging";

const OCCLUSION = [0, 10, 20, 30, 40, 50, 60] as const;
const CONVENTIONAL = [100, 82, 44, 27, 17, 9, 0] as const;
const RETRACED = [100, 99, 97, 95, 91, 83, 0] as const;
const WIDTH = 560;
const HEIGHT = 205;
const PAD = { left: 42, right: 18, top: 14, bottom: 32 };

function pointX(index: number) {
  return PAD.left + (index / (OCCLUSION.length - 1)) * (WIDTH - PAD.left - PAD.right);
}
function pointY(value: number) {
  return PAD.top + ((100 - value) / 100) * (HEIGHT - PAD.top - PAD.bottom);
}
function pathFor(values: readonly number[], visible: number) {
  return values
    .slice(0, visible + 1)
    .map((value, index) => `${index === 0 ? "M" : "L"}${pointX(index)},${pointY(value)}`)
    .join(" ");
}

/**
 * A local, illustrative scenario. The preview applies each occlusion mask to
 * the current grayscale print, while the two curves represent a fixed
 * hypothetical comparison, not results from a live matcher or a test cohort.
 */
export function OcclusionSurvivalCurve({ print }: { print: GrayImage | null }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [step, setStep] = React.useState(-1);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !print) return;
    const width = canvas.width;
    const height = canvas.height;
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      const sourceY = Math.min(print.height - 1, Math.floor((y / height) * print.height));
      for (let x = 0; x < width; x += 1) {
        const sourceX = Math.min(print.width - 1, Math.floor((x / width) * print.width));
        const value = print.data[sourceY * print.width + sourceX] ?? 0;
        const offset = (y * width + x) * 4;
        image.data[offset] = value;
        image.data[offset + 1] = value;
        image.data[offset + 2] = value;
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const amount = step < 0 ? 0 : OCCLUSION[step];
    if (amount > 0) {
      const maskWidth = Math.round((width * amount) / 100);
      context.fillStyle = "rgba(9, 15, 25, 0.9)";
      context.fillRect(width - maskWidth, 0, maskWidth, height);
      context.strokeStyle = "rgba(255, 255, 255, 0.2)";
      context.lineWidth = 1;
      for (let x = width - maskWidth - height; x < width; x += 14) {
        context.beginPath();
        context.moveTo(x, height);
        context.lineTo(x + height, 0);
        context.stroke();
      }
    }
  }, [print, step]);

  React.useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const run = React.useCallback(() => {
    if (!print || running) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setStep(0);
    setRunning(true);
    const advance = (next: number) => {
      timerRef.current = setTimeout(() => {
        setStep(next);
        if (next >= OCCLUSION.length - 1) {
          setRunning(false);
          timerRef.current = null;
        } else {
          advance(next + 1);
        }
      }, 650);
    };
    advance(1);
  }, [print, running]);

  const shown = Math.max(step, 0);
  const active = step >= 0;

  return (
    <section className="card-surface top-light mt-4 p-3.5 sm:p-4" aria-labelledby="occlusion-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mono-label flex items-center gap-1.5"><Activity className="h-3 w-3" /> local scenario</p>
          <h2 id="occlusion-title" className="mt-1 font-display text-[15px] font-medium text-ink">
            Occlusion break-point survival curve
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-ink-muted">
            {print
              ? "The preview masks your current print in this tab. The plotted lines are an illustrative scenario, not a live matcher result or cohort measurement."
              : "Load a print to run the local mask preview. The plotted lines are an illustrative scenario, not a measured result."}
          </p>
        </div>
        <Button type="button" size="sm" variant="scan" disabled={!print || running} onClick={run}>
          <Play className="h-3.5 w-3.5" />
          {running ? "Simulating" : "Run occlusion test"}
        </Button>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_190px]">
        <div className="min-w-0 rounded-xl border border-line bg-canvas-deep/40 p-2">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full" role="img" aria-labelledby="occlusion-chart-title occlusion-chart-description">
            <title id="occlusion-chart-title">Illustrative match stability by simulated occlusion</title>
            <desc id="occlusion-chart-description">Conventional acceptance falls rapidly near 20 percent occlusion. Retraced stability remains higher through 50 percent, then both stop at the 60 percent safety cutoff.</desc>
            {[0, 25, 50, 75, 100].map((value) => (
              <g key={value}>
                <line x1={PAD.left} x2={WIDTH - PAD.right} y1={pointY(value)} y2={pointY(value)} className="stroke-line" strokeDasharray="3 5" />
                <text x={PAD.left - 8} y={pointY(value) + 3} textAnchor="end" className="fill-ink-faint" fontSize="9">{value}</text>
              </g>
            ))}
            <line x1={pointX(6)} x2={pointX(6)} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="stroke-crit/70" strokeDasharray="4 4" />
            <text x={pointX(6) - 4} y={PAD.top + 10} textAnchor="end" className="fill-crit" fontSize="8">safety cutoff</text>
            <path d={pathFor(CONVENTIONAL, shown)} fill="none" className="stroke-seal" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d={pathFor(RETRACED, shown)} fill="none" className="stroke-scan" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {OCCLUSION.slice(0, shown + 1).map((value, index) => (
              <g key={value}>
                <circle cx={pointX(index)} cy={pointY(CONVENTIONAL[index])} r="3.5" className="fill-seal" />
                <circle cx={pointX(index)} cy={pointY(RETRACED[index])} r="3.5" className="fill-scan" />
                <text x={pointX(index)} y={HEIGHT - 10} textAnchor="middle" className="fill-ink-faint" fontSize="9">{value}%</text>
              </g>
            ))}
            <text x={WIDTH / 2} y={HEIGHT - 1} textAnchor="middle" className="fill-ink-faint" fontSize="9">simulated occlusion</text>
          </svg>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 px-1 font-mono text-[9px] text-ink-muted" aria-live="polite">
            <span className="inline-flex items-center gap-1.5"><i className="h-1.5 w-3 rounded bg-seal" /> Conventional Scanner Acceptance</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-1.5 w-3 rounded bg-scan" /> Retraced Match Stability</span>
            <span>{active ? `Current step: ${OCCLUSION[shown]}%` : "Ready for a local run"}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-xl border border-line bg-canvas-deep/40">
            <canvas ref={canvasRef} width={320} height={192} className="block aspect-[5/3] w-full object-cover" aria-label="Current print with simulated occlusion mask" />
            {!print ? <div className="absolute inset-0 grid place-items-center px-3 text-center font-mono text-[10px] text-ink-faint">Load a print to preview the mask</div> : null}
            <span className="absolute bottom-2 left-2 rounded bg-canvas/90 px-1.5 py-1 font-mono text-[8px] uppercase text-ink">{active ? `${OCCLUSION[shown]}% masked` : "current print"}</span>
          </div>
          <div className="rounded-xl border border-line bg-canvas-deep/40 p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">Illustrative stability</p>
            <p className="mt-1 font-display text-[20px] text-ink">{active ? `${RETRACED[shown]}%` : "Not run"}</p>
            <p className="text-[10px] leading-relaxed text-ink-muted">Safety cutoff stays active at 60% occlusion.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
