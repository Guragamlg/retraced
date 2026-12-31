"use client";

import * as React from "react";
import { Activity, AlertTriangle, FileImage, RotateCcw, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadImageFromUrl, applyCLAHE, type GrayImage } from "@/lib/imaging";
import { compareDescriptors, describeRidgePattern } from "@/lib/vault/descriptor";
import { OpticalInspection } from "@/components/optical-inspection";

const SAMPLE = "/samples/sample-06.jpg";
type Stress = "none" | "pen" | "dry" | "moisture" | "scar" | "partial" | "blur" | "brightness" | "occlusion" | "rotation";
const STRESS: { id: Stress; label: string }[] = [{ id: "none", label: "Base" }, { id: "pen", label: "Ink stroke" }, { id: "dry", label: "Dry fissures" }, { id: "moisture", label: "Oil bridge" }, { id: "scar", label: "Scar crease" }, { id: "partial", label: "Low pressure" }, { id: "blur", label: "Soft blur" }, { id: "brightness", label: "Low light" }, { id: "occlusion", label: "Mask patch" }, { id: "rotation", label: "Rotate" }];
function draw(canvas: HTMLCanvasElement | null, image: GrayImage | null) {
  if (!canvas || !image) return;
  canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const rgba = ctx.createImageData(image.width, image.height);
  for (let i = 0; i < image.data.length; i++) { const n = i * 4; rgba.data[n] = image.data[i] ?? 0; rgba.data[n + 1] = image.data[i] ?? 0; rgba.data[n + 2] = image.data[i] ?? 0; rgba.data[n + 3] = 255; }
  ctx.putImageData(rgba, 0, 0);
}
type CandidateMinutia = { x: number; y: number; kind: "ending" | "bifurcation" };
function extractCandidateMinutiae(image: GrayImage): CandidateMinutia[] {
  const size = 128;
  const values = new Uint8Array(size * size);
  let mean = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const sx = Math.min(image.width - 1, Math.floor((x / size) * image.width)); const sy = Math.min(image.height - 1, Math.floor((y / size) * image.height)); const value = image.data[sy * image.width + sx] ?? 0; values[y * size + x] = value; mean += value; }
  mean /= values.length;
  let ridge = new Uint8Array(values.map((value) => Number(value < mean)));
  const at = (x: number, y: number) => ridge[y * size + x] ?? 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let iteration = 0; iteration < 18; iteration++) {
      const remove: number[] = [];
      for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
        if (!at(x, y)) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const count = p.reduce((sum, value) => sum + value, 0);
        let transitions = 0; for (let i = 0; i < p.length; i++) if (p[i] === 0 && p[(i + 1) % p.length] === 1) transitions++;
        const productA = pass === 0 ? p[0] * p[2] * p[4] : p[0] * p[2] * p[6];
        const productB = pass === 0 ? p[2] * p[4] * p[6] : p[0] * p[4] * p[6];
        if (count >= 2 && count <= 6 && transitions === 1 && productA === 0 && productB === 0) remove.push(y * size + x);
      }
      if (!remove.length) break;
      for (const index of remove) ridge[index] = 0;
    }
  }
  const candidates: CandidateMinutia[] = [];
  for (let y = 2; y < size - 2; y++) for (let x = 2; x < size - 2; x++) {
    if (!at(x, y)) continue;
    const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
    let transitions = 0; for (let i = 0; i < p.length; i++) if (p[i] === 0 && p[(i + 1) % p.length] === 1) transitions++;
    const kind = transitions === 1 ? "ending" : transitions === 3 ? "bifurcation" : null;
    if (!kind || candidates.some((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < 5)) continue;
    candidates.push({ x, y, kind });
    if (candidates.length >= 80) return candidates;
  }
  return candidates;
}

function transform(source: GrayImage, stress: Stress): GrayImage {
  const { width, height } = source; const data = new Uint8ClampedArray(source.data.length);
  let mean = 0; for (const value of source.data) mean += value; mean /= Math.max(1, source.data.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sx = x; let sy = y;
    if (stress === "rotation") { const angle = 0.12; const cx = width / 2; const cy = height / 2; sx = Math.round(Math.cos(angle) * (x - cx) + Math.sin(angle) * (y - cy) + cx); sy = Math.round(-Math.sin(angle) * (x - cx) + Math.cos(angle) * (y - cy) + cy); }
    let v = source.data[Math.max(0, Math.min(height - 1, sy)) * width + Math.max(0, Math.min(width - 1, sx))] ?? 0;
    if (stress === "brightness") v = Math.max(0, Math.round((v - 128) * 0.48 + 85));
    if (stress === "blur") { let total = 0; let count = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { total += source.data[Math.max(0, Math.min(height - 1, y + dy)) * width + Math.max(0, Math.min(width - 1, x + dx))] ?? 0; count++; } v = Math.round(total / count); }
    if (stress === "occlusion" && x > width * 0.58 && x < width * 0.77 && y > height * 0.22 && y < height * 0.69) v = 220;
    if (stress === "pen") {
      const center = width * 0.29 + y * 0.34 + Math.sin(y / 10) * width * 0.009;
      const pressure = Math.sin(Math.PI * Math.max(0, Math.min(1, y / height)));
      const halfWidth = 1.1 + pressure * 3.2;
      const distance = Math.abs(x - center);
      if (distance < halfWidth + 2) { const ink = Math.max(0, 0.84 - distance / (halfWidth + 2)) * pressure; v = Math.round(v * (1 - ink) + 18 * ink); }
    }
    if (stress === "dry" && mean > v && x > width * 0.12 && x < width * 0.88) {
      const crack = Math.abs(Math.sin(x * 0.13 + y * 0.17 + Math.sin(y * 0.031) * 2));
      if (crack < 0.055 && Math.sin(y * 0.071 + x * 0.019) > -0.45) v = Math.min(250, v + 74);
    }
    if (stress === "moisture") {
      const nx = (x - width * 0.63) / (width * 0.18); const ny = (y - height * 0.48) / (height * 0.22);
      const wet = Math.max(0, 1 - nx * nx - ny * ny);
      if (wet > 0) v = Math.round(v * (1 - wet * 0.72) + 46 * wet * 0.72);
    }
    if (stress === "scar") {
      const line = width * 0.61 + y * 0.075 + Math.sin(y / 8) * 1.4;
      const distance = Math.abs(x - line);
      if (distance < 1.25) v = 24;
      else if (distance < 4 && x < line) v = source.data[y * width + Math.max(0, x - 2)] ?? v;
      else if (distance < 4) v = source.data[y * width + Math.min(width - 1, x + 2)] ?? v;
    }
    if (stress === "partial") {
      const fade = Math.max(0, Math.min(0.82, (width * 0.35 - x) / (width * 0.35)));
      v = Math.round(v * (1 - fade) + 128 * fade);
    }
    data[y * width + x] = v;
  }
  return { width, height, data };
}
function Canvas({ image, label }: { image: GrayImage | null; label: string }) { const ref = React.useRef<HTMLCanvasElement>(null); React.useEffect(() => draw(ref.current, image), [image]); return <div className="overflow-hidden rounded-xl border border-line bg-canvas-deep"><canvas ref={ref} className="aspect-square h-auto w-full object-contain" aria-label={label} role="img" />{!image ? <div className="grid aspect-square place-items-center font-mono text-xs text-ink-faint">No sample loaded</div> : null}</div>; }

export function ForensicLab() {
  const [base, setBase] = React.useState<GrayImage | null>(null);
  const [stress, setStress] = React.useState<Stress>("none");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [selectedName, setSelectedName] = React.useState("Bundled sample");
  React.useEffect(() => { void loadImageFromUrl(SAMPLE, "forensic lab sample").then(({ gray }) => setBase(gray)).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the bundled sample.")); }, []);
  const stressed = React.useMemo(() => base ? transform(base, stress) : null, [base, stress]);
  const result = React.useMemo(() => stressed ? applyCLAHE(stressed, 2, 8).image : null, [stressed]);
  const descriptor = React.useMemo(() => result ? describeRidgePattern(result) : null, [result]);
  const candidates = React.useMemo(() => result ? extractCandidateMinutiae(result) : [], [result]);
  const baseline = React.useMemo(() => base ? describeRidgePattern(applyCLAHE(base, 2, 8).image) : null, [base]);
  const similarity = descriptor && baseline ? Math.round(compareDescriptors(descriptor, baseline).score * 100) : null;
  async function upload(file?: File) { if (!file) return; setBusy(true); setError(""); try { const url = URL.createObjectURL(file); try { const loaded = await loadImageFromUrl(url, file.name); setBase(loaded.gray); setSelectedName(file.name); setStress("none"); } finally { URL.revokeObjectURL(url); } } catch (e) { setError(e instanceof Error ? e.message : "Image could not be read locally."); } finally { setBusy(false); } }
  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
    <header className="card-surface optical-reticle architectural-grid relative mb-8 flex flex-wrap items-end justify-between gap-4 overflow-hidden p-5 sm:p-7"><div className="relative z-10"><p className="mono-label">Retraced / bench 02</p><h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink sm:text-5xl">Forensic Lab</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">Inspect image recovery and ridge descriptors on this device. Use a bundled sample or upload a print. This page does not request camera access.</p></div><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 font-mono text-[10px] uppercase tracking-wider text-ink"><FileImage className="h-4 w-4 text-scan" />{busy ? "Reading locally" : "Open image"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} /></label></header>
    {error ? <p role="alert" className="mb-4 rounded-lg border border-warn/40 bg-warn/10 p-3 text-sm text-warn">{error}</p> : null}
    <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]"><section className="card-surface p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl text-ink">Image processing bench</h2><span className="font-mono text-[9px] text-ink-faint">{selectedName} · {base ? `${base.width} × ${base.height}` : "loading"}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><div><p className="mb-2 mono-label">Input / stress</p><Canvas image={stressed} label="Input fingerprint with selected stress condition" /></div><div><p className="mb-2 mono-label">CLAHE / clip 2.0</p><Canvas image={result} label="Locally contrast-enhanced fingerprint" /></div><div><p className="mb-2 mono-label">Ridge / minutiae candidates</p><div className="relative overflow-hidden rounded-xl border border-line bg-canvas-deep"><Canvas image={result} label="Processed print with heuristic minutiae candidate overlay" /><svg viewBox="0 0 128 128" preserveAspectRatio="none" aria-label={`${candidates.length} heuristic minutiae candidates`} role="img" className="pointer-events-none absolute inset-0 h-full w-full">{candidates.map((point, index) => <circle key={`${point.kind}-${index}`} cx={point.x} cy={point.y} r="1.3" fill={point.kind === "ending" ? "var(--scan)" : "var(--seal)"} stroke="var(--canvas)" strokeWidth="0.4" />)}</svg><div className="absolute bottom-1.5 left-1.5 rounded border border-line bg-canvas/90 px-2 py-1 font-mono text-[8px] text-ink">{descriptor?.tiles.length ?? "--"} tiles · {candidates.length} candidates</div></div><p className="mt-2 text-[9px] leading-relaxed text-ink-faint">Crossing-number candidates from a thinned binary preview. Heuristic only, not verified minutiae or an identity result.</p></div></div>
      <div className="mt-4"><p className="mb-2 mono-label">Multi-hazard arena · synthetic transforms</p><div className="flex flex-wrap gap-2">{STRESS.map((item) => <button key={item.id} type="button" aria-pressed={stress === item.id} onClick={() => setStress(item.id)} className={`min-h-10 rounded-full border px-3 font-mono text-[9px] uppercase tracking-wider ${stress === item.id ? "border-scan/50 bg-scan/10 text-scan" : "border-line text-ink-muted hover:text-ink"}`}>{item.label}</button>)}</div><p className="mt-2 text-[10px] text-ink-faint">Transformations are synthetic and deterministic, not a population study or sensor measurement.</p></div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3"><Metric label="Feature agreement" value={similarity === null ? "--" : `${similarity}%`} note="Descriptor comparison, not matcher FAR/FRR" /><Metric label="Image dimensions" value={base ? `${base.width} × ${base.height}` : "--"} note="Pixels stay in this tab" /><Metric label="Capture path" value="USB bridge or file" note="No camera acquisition" /></div>
    </section><aside className="space-y-4"><section className="card-surface p-4"><div className="flex items-center gap-2"><Waves className="h-4 w-4 text-scan" /><h2 className="font-display text-lg text-ink">Comparator notes</h2></div><p className="mt-2 text-xs leading-relaxed text-ink-muted">The comparison score uses descriptor histogram distance and tile-count difference between the base sample and current stress version. It is an exploratory similarity, not a validated fingerprint matcher score.</p><div className="mt-4 rounded-lg border border-line bg-canvas-deep/45 p-3"><p className="mono-label">Computed now</p><p className="mt-1 font-mono text-[10px] text-ink">CLAHE 8 × 8 · local ridge tiles · histogram</p></div><Button variant="outline" className="mt-4 min-h-11 w-full" onClick={() => { setStress("none"); void loadImageFromUrl(SAMPLE, "forensic lab reset").then(({ gray }) => { setBase(gray); setSelectedName("Bundled sample"); }); }}><RotateCcw className="h-3.5 w-3.5" />Reset bundled sample</Button></section><section className="rounded-xl border border-warn/35 bg-warn/5 p-4"><div className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" /><div><h2 className="font-mono text-[10px] uppercase tracking-wider text-warn">Not a forensic conclusion</h2><p className="mt-2 text-[11px] leading-relaxed text-ink-muted">Sample transforms do not establish accuracy, liveness, demographic fairness, or spoof resistance. Keep a trained reviewer in the decision path.</p></div></div></section><section className="card-surface p-4"><Activity className="h-4 w-4 text-scan" /><h2 className="mt-2 font-display text-lg text-ink">Allowed inputs</h2><p className="mt-1 text-xs leading-relaxed text-ink-muted">USB scanner bridge, file upload, and bundled samples are supported. Camera-based fingerprint capture is not available.</p></section></aside></div>
    <div className="mt-4"><OpticalInspection raw={stressed} enhanced={result} /></div>
  </div>;
}
function Metric({ label, value, note }: { label: string; value: string; note: string }) { return <div className="rounded-lg border border-line bg-surface/40 p-3"><p className="mono-label">{label}</p><p className="mt-1 font-mono text-sm tabular text-ink">{value}</p><p className="mt-1 text-[9px] leading-relaxed text-ink-faint">{note}</p></div>; }
