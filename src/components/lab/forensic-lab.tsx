"use client";

import * as React from "react";
import { Activity, AlertTriangle, FileImage, Fingerprint, RotateCcw, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadImageFromUrl, applyCLAHE, type GrayImage } from "@/lib/imaging";
import { compareDescriptors, describeRidgePattern } from "@/lib/vault/descriptor";

const SAMPLE = "/samples/sample-06.jpg";
type Stress = "none" | "blur" | "brightness" | "occlusion" | "rotation";
const STRESS: { id: Stress; label: string }[] = [{ id: "none", label: "Base" }, { id: "blur", label: "Soft blur" }, { id: "brightness", label: "Low light" }, { id: "occlusion", label: "Mask patch" }, { id: "rotation", label: "Rotate" }];
function draw(canvas: HTMLCanvasElement | null, image: GrayImage | null) {
  if (!canvas || !image) return;
  canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const rgba = ctx.createImageData(image.width, image.height);
  for (let i = 0; i < image.data.length; i++) { const n = i * 4; rgba.data[n] = image.data[i] ?? 0; rgba.data[n + 1] = image.data[i] ?? 0; rgba.data[n + 2] = image.data[i] ?? 0; rgba.data[n + 3] = 255; }
  ctx.putImageData(rgba, 0, 0);
}
function transform(source: GrayImage, stress: Stress): GrayImage {
  const { width, height } = source; const data = new Uint8ClampedArray(source.data.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sx = x; let sy = y;
    if (stress === "rotation") { const angle = 0.12; const cx = width / 2; const cy = height / 2; sx = Math.round(Math.cos(angle) * (x - cx) + Math.sin(angle) * (y - cy) + cx); sy = Math.round(-Math.sin(angle) * (x - cx) + Math.cos(angle) * (y - cy) + cy); }
    let v = source.data[Math.max(0, Math.min(height - 1, sy)) * width + Math.max(0, Math.min(width - 1, sx))] ?? 0;
    if (stress === "brightness") v = Math.max(0, Math.round((v - 128) * 0.48 + 85));
    if (stress === "blur") { let total = 0; let count = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { total += source.data[Math.max(0, Math.min(height - 1, y + dy)) * width + Math.max(0, Math.min(width - 1, x + dx))] ?? 0; count++; } v = Math.round(total / count); }
    if (stress === "occlusion" && x > width * 0.58 && x < width * 0.77 && y > height * 0.22 && y < height * 0.69) v = 220;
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
  const baseline = React.useMemo(() => base ? describeRidgePattern(applyCLAHE(base, 2, 8).image) : null, [base]);
  const similarity = descriptor && baseline ? Math.round(compareDescriptors(descriptor, baseline).score * 100) : null;
  async function upload(file?: File) { if (!file) return; setBusy(true); setError(""); try { const url = URL.createObjectURL(file); try { const loaded = await loadImageFromUrl(url, file.name); setBase(loaded.gray); setSelectedName(file.name); setStress("none"); } finally { URL.revokeObjectURL(url); } } catch (e) { setError(e instanceof Error ? e.message : "Image could not be read locally."); } finally { setBusy(false); } }
  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="mono-label">Retraced / bench 02</p><h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink sm:text-5xl">Forensic Lab</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">Inspect image recovery and ridge descriptors on this device. Use a bundled sample or upload a print. This page does not request camera access.</p></div><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 font-mono text-[10px] uppercase tracking-wider text-ink"><FileImage className="h-4 w-4 text-scan" />{busy ? "Reading locally" : "Open image"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} /></label></header>
    {error ? <p role="alert" className="mb-4 rounded-lg border border-warn/40 bg-warn/10 p-3 text-sm text-warn">{error}</p> : null}
    <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]"><section className="card-surface p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl text-ink">Image processing bench</h2><span className="font-mono text-[9px] text-ink-faint">{selectedName} · {base ? `${base.width} × ${base.height}` : "loading"}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><div><p className="mb-2 mono-label">Input / stress</p><Canvas image={stressed} label="Input fingerprint with selected stress condition" /></div><div><p className="mb-2 mono-label">CLAHE / clip 2.0</p><Canvas image={result} label="Locally contrast-enhanced fingerprint" /></div><div><p className="mb-2 mono-label">Ridge map / descriptor</p><div className="flex aspect-square flex-col justify-center rounded-xl border border-line bg-canvas-deep p-4"><Fingerprint className="mb-3 h-7 w-7 text-scan" /><p className="font-mono text-xs text-ink">{descriptor?.tiles.length ?? "--"} ridge tiles</p><p className="mt-1 font-mono text-[9px] text-ink-faint">{descriptor ? `${(descriptor.tiles.reduce((n, t) => n + t.coherence, 0) / Math.max(1, descriptor.tiles.length) * 100).toFixed(1)}% mean coherence` : "Computed locally"}</p><p className="mt-3 text-[10px] leading-relaxed text-ink-faint">Descriptor preview only. It is not a verified identity result.</p></div></div></div>
      <div className="mt-4"><p className="mb-2 mono-label">Multi-hazard arena · synthetic transforms</p><div className="flex flex-wrap gap-2">{STRESS.map((item) => <button key={item.id} type="button" aria-pressed={stress === item.id} onClick={() => setStress(item.id)} className={`min-h-10 rounded-full border px-3 font-mono text-[9px] uppercase tracking-wider ${stress === item.id ? "border-scan/50 bg-scan/10 text-scan" : "border-line text-ink-muted hover:text-ink"}`}>{item.label}</button>)}</div><p className="mt-2 text-[10px] text-ink-faint">Transformations are synthetic and deterministic, not a population study or sensor measurement.</p></div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3"><Metric label="Feature agreement" value={similarity === null ? "--" : `${similarity}%`} note="Descriptor comparison, not matcher FAR/FRR" /><Metric label="Image dimensions" value={base ? `${base.width} × ${base.height}` : "--"} note="Pixels stay in this tab" /><Metric label="Capture path" value="USB bridge or file" note="No camera acquisition" /></div>
    </section><aside className="space-y-4"><section className="card-surface p-4"><div className="flex items-center gap-2"><Waves className="h-4 w-4 text-scan" /><h2 className="font-display text-lg text-ink">Comparator notes</h2></div><p className="mt-2 text-xs leading-relaxed text-ink-muted">The comparison score uses descriptor histogram distance and tile-count difference between the base sample and current stress version. It is an exploratory similarity, not a validated fingerprint matcher score.</p><div className="mt-4 rounded-lg border border-line bg-canvas-deep/45 p-3"><p className="mono-label">Computed now</p><p className="mt-1 font-mono text-[10px] text-ink">CLAHE 8 × 8 · local ridge tiles · histogram</p></div><Button variant="outline" className="mt-4 min-h-11 w-full" onClick={() => { setStress("none"); void loadImageFromUrl(SAMPLE, "forensic lab reset").then(({ gray }) => { setBase(gray); setSelectedName("Bundled sample"); }); }}><RotateCcw className="h-3.5 w-3.5" />Reset bundled sample</Button></section><section className="rounded-xl border border-warn/35 bg-warn/5 p-4"><div className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" /><div><h2 className="font-mono text-[10px] uppercase tracking-wider text-warn">Not a forensic conclusion</h2><p className="mt-2 text-[11px] leading-relaxed text-ink-muted">Sample transforms do not establish accuracy, liveness, demographic fairness, or spoof resistance. Keep a trained reviewer in the decision path.</p></div></div></section><section className="card-surface p-4"><Activity className="h-4 w-4 text-scan" /><h2 className="mt-2 font-display text-lg text-ink">Allowed inputs</h2><p className="mt-1 text-xs leading-relaxed text-ink-muted">USB scanner bridge, file upload, and bundled samples are supported. Camera-based fingerprint capture is not available.</p></section></aside></div>
  </div>;
}
function Metric({ label, value, note }: { label: string; value: string; note: string }) { return <div className="rounded-lg border border-line bg-surface/40 p-3"><p className="mono-label">{label}</p><p className="mt-1 font-mono text-sm tabular text-ink">{value}</p><p className="mt-1 text-[9px] leading-relaxed text-ink-faint">{note}</p></div>; }
