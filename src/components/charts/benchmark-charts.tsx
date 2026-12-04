"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type Series = {
  id: string;
  label: string;
  color: string;
  points: Array<{ x?: number; y?: number; fpr?: number; tpr?: number }>;
};

/**
 * ROC curve on a log scale horizontal axis. Rendered as plain SVG so it
 * inherits every theme token and stays crisp at any size.
 */
export function RocChart({
  series,
  className,
}: {
  series: Series[];
  className?: string;
}) {
  const width = 420;
  const height = 260;
  const pad = { top: 14, right: 16, bottom: 34, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const logMin = Math.log10(0.00008);
  const logMax = Math.log10(0.12);
  const sx = (x: number) => pad.left + ((Math.log10(Math.max(x, 10 ** logMin)) - logMin) / (logMax - logMin)) * plotW;
  const sy = (y: number) => pad.top + (1 - y) * plotH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn("w-full", className)} role="img" aria-label="Receiver operating characteristic curves for both models">
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={pad.left}
            x2={pad.left + plotW}
            y1={sy(tick)}
            y2={sy(tick)}
            stroke="var(--line)"
            strokeWidth="1"
            strokeDasharray={tick === 0 ? undefined : "2 4"}
          />
          <text x={pad.left - 8} y={sy(tick) + 3.5} textAnchor="end" fontSize="9" fill="var(--ink-faint)" fontFamily="var(--font-mono)">
            {(tick * 100).toFixed(0)}
          </text>
        </g>
      ))}
      {[0.0001, 0.001, 0.01, 0.1].map((tick) => (
        <text key={tick} x={sx(tick)} y={height - 14} textAnchor="middle" fontSize="9" fill="var(--ink-faint)" fontFamily="var(--font-mono)">
          {tick < 0.01 ? tick.toFixed(4) : tick.toFixed(2)}
        </text>
      ))}
      <text x={pad.left + plotW / 2} y={height - 2} textAnchor="middle" fontSize="8.5" fill="var(--ink-faint)" fontFamily="var(--font-mono)" letterSpacing="0.1em">
        FALSE ACCEPT RATE
      </text>
      {series.map((line) => {
        const at = (point: { x?: number; y?: number; fpr?: number; tpr?: number }) => ({
          x: point.x ?? point.fpr ?? 0,
          y: point.y ?? point.tpr ?? 0,
        });
        const d = line.points
          .map((point, index) => {
            const { x, y } = at(point);
            return `${index === 0 ? "M" : "L"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
          })
          .join(" ");
        return (
          <g key={line.id}>
            <path d={d} fill="none" stroke={line.color} strokeWidth="1.8" strokeLinecap="round" />
            {line.points.map((point, index) => {
              const { x, y } = at(point);
              return <circle key={index} cx={sx(x)} cy={sy(y)} r="2.1" fill={line.color} />;
            })}
          </g>
        );
      })}
      <line x1={pad.left} x2={pad.left} y1={pad.top} y2={pad.top + plotH} stroke="var(--line-strong)" />
      <line x1={pad.left} x2={pad.left + plotW} y1={pad.top + plotH} y2={pad.top + plotH} stroke="var(--line-strong)" />
    </svg>
  );
}

/** Grouped bars for size, latency and accuracy comparison. */
export function GroupedBars({
  rows,
  className,
  unit = "",
  maxOverride,
  format = (value: number) => value.toString(),
}: {
  rows: Array<{ label: string; values: Array<{ label: string; value: number; color: string }> }>;
  className?: string;
  unit?: string;
  maxOverride?: number;
  format?: (value: number) => string;
}) {
  const max = maxOverride ?? Math.max(...rows.flatMap((row) => row.values.map((value) => value.value)));
  return (
    <div className={cn("space-y-4", className)}>
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-[12.5px] text-ink">{row.label}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
              {row.values.map((value) => `${value.label} ${format(value.value)}${unit}`).join("  /  ")}
            </span>
          </div>
          <div className="space-y-1">
            {row.values.map((value) => (
              <div key={value.label} className="flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line/70">
                  <div
                    className="h-full rounded-full transition-[width] duration-700"
                    style={{ width: `${Math.max(2, (value.value / max) * 100)}%`, background: value.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Sparkline for latency history in the studio. */
export function Sparkline({
  values,
  className,
  color = "var(--scan)",
}: {
  values: number[];
  className?: string;
  color?: string;
}) {
  const width = 120;
  const height = 28;
  const max = Math.max(1, ...values);
  const min = Math.min(...values, 0);
  const d = values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * width;
      const y = height - ((value - min) / Math.max(0.0001, max - min)) * height;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn("h-7 w-[120px]", className)} aria-hidden="true">
      {values.length > 1 ? <path d={d} fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round" /> : null}
    </svg>
  );
}
