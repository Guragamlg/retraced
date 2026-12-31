import type { GrayImage } from "@/lib/imaging";

export type GrayHistogram = {
  bins: number[];
  mean: number;
  deviation: number;
  p05: number;
  p95: number;
  spread: number;
};

/** Compute a true 64-bin histogram from 8-bit grayscale pixels. */
export function grayHistogram(image: GrayImage, binCount = 64): GrayHistogram {
  const bins = new Array<number>(binCount).fill(0);
  const data = image.data;
  let total = 0;
  let sum = 0;
  let squareSum = 0;
  for (let i = 0; i < data.length; i += 1) {
    const value = data[i] ?? 0;
    const bin = Math.min(binCount - 1, Math.floor((value / 256) * binCount));
    bins[bin] = (bins[bin] ?? 0) + 1;
    total += 1;
    sum += value;
    squareSum += value * value;
  }
  const quantile = (fraction: number) => {
    const target = Math.ceil(total * fraction);
    let accumulated = 0;
    for (let index = 0; index < bins.length; index += 1) {
      accumulated += bins[index] ?? 0;
      if (accumulated >= target) return Math.min(255, Math.round((index + 0.5) * 256 / binCount));
    }
    return 255;
  };
  const mean = total ? sum / total : 0;
  const deviation = total ? Math.sqrt(Math.max(0, squareSum / total - mean * mean)) : 0;
  const p05 = quantile(0.05);
  const p95 = quantile(0.95);
  return { bins, mean, deviation, p05, p95, spread: p95 - p05 };
}
