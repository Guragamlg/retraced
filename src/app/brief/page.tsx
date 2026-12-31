import type { Metadata } from "next";
import Link from "next/link";
import { GmsMark } from "@/components/brand/gms-mark";
import { BriefQr } from "@/components/brief/brief-qr";
import { BriefPrintButton } from "@/components/brief/brief-print-button";
import { MODEL_LIST } from "@/lib/models";

const BUILD_SHA = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_GIT_SHA ?? "67ce86f").slice(0, 7);

export const metadata: Metadata = {
  title: "Judge Technical Brief",
  description: "Printable technical and impact brief for the Retraced edge biometrics lab.",
};

export default function BriefPage() {
  return (
    <main className="brief-page mx-auto w-full max-w-5xl px-4 py-5 sm:px-8 sm:py-8">
      <style>{`
        @page { size: A4 portrait; margin: 9mm; }
        @media print {
          html, body { background: #fff !important; color: #0b132b !important; }
          body { min-height: auto !important; }
          .brief-page { width: 192mm !important; max-width: none !important; padding: 0 !important; margin: 0 !important; }
          .brief-sheet { min-height: 0 !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; }
          .brief-screen-only { display: none !important; }
          .brief-sheet, .brief-sheet * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      `}</style>
      <div className="brief-screen-only mb-3 flex items-center justify-between gap-3">
        <Link href="/" className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint hover:text-ink">Retraced overview</Link>
        <BriefPrintButton />
      </div>

      <article className="brief-sheet overflow-hidden rounded-2xl border border-line bg-surface p-4 text-ink shadow-[0_18px_60px_rgba(0,0,0,0.12)] sm:p-6">
        <header className="flex items-center justify-between gap-4 border-b border-line pb-3">
          <div className="flex items-center gap-3"><GmsMark size={42} priority /><div><p className="font-mono text-[8px] uppercase tracking-[0.16em] text-ink-faint">GEMS Millennium School, Sharjah</p><h1 className="mt-0.5 font-display text-[24px] font-semibold tracking-[-0.04em]">Retraced <span className="text-scan">/ Edge Biometrics Lab</span></h1></div></div>
          <div className="text-right font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint"><p>Retraced v3.2 · Build {BUILD_SHA}</p><p className="mt-1">GEMS Millennium School</p></div>
        </header>

        <section className="mt-3 grid gap-3 sm:grid-cols-[1.1fr_0.9fr]">
          <div><p className="font-mono text-[8px] uppercase tracking-[0.14em] text-scan">Technical and impact spec</p><h2 className="mt-1 font-display text-[19px] font-medium leading-tight">Browser-side fingerprint restoration and verification.</h2><p className="mt-1.5 text-[10px] leading-relaxed text-ink-muted">Retraced accepts a USB reader frame, restores local contrast with CLAHE, runs quantized ONNX models on the browser CPU, and keeps biometric templates encrypted before account storage.</p></div>
          <ArchitectureDiagram />
        </section>

        <section className="mt-3 grid gap-2 sm:grid-cols-4" aria-label="System properties">
          <Spec title="Local processing" value="CLAHE + ONNX Runtime Web" note="NHWC float32 input, grayscale replicated, divided by 255." />
          <Spec title="Encrypted vault" value="AES-256-GCM" note="Fresh random 96-bit IV per payload. Key held in browser IndexedDB." />
          <Spec title="Capture" value="Reader, bridge or file" note="WebHID, loopback folder bridge, clipboard, upload and built-in samples." />
          <Spec title="Optical inspection" value="Computed 64-bin histogram" note="Measured raw and CLAHE contrast spread from the rendered preview buffer." />
        </section>

        <section className="mt-3 rounded-xl border border-line bg-canvas-deep/30 p-3" aria-labelledby="brief-models">
          <div className="flex items-center justify-between gap-2"><h2 id="brief-models" className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">Model reference profile</h2><span className="font-mono text-[8px] text-ink-faint">Project-reported figures, not independent certification</span></div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">{MODEL_LIST.map((model) => <div key={model.id} className="rounded-lg border border-line bg-surface/55 p-2.5"><div className="flex items-baseline justify-between gap-2"><h3 className="font-display text-[13px] font-medium">{model.name}</h3><span className="font-mono text-[8px] text-scan">{model.quantization}</span></div><dl className="mt-1.5 grid grid-cols-3 gap-1.5 font-mono"><Metric label="model" value={model.sizeLabel} /><Metric label="reference latency" value={`${model.latencyMs} ms`} /><Metric label="validation" value={`${(model.valAccuracy * 100).toFixed(1)}%`} /></dl></div>)}</div>
        </section>

        <section className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface/45 p-3"><h2 className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">Trust boundary and limits</h2><p className="mt-1.5 text-[9.5px] leading-relaxed text-ink-muted">Capture pixels and inference remain in the browser. Supabase stores encrypted template bytes and account metadata. A compromised device or page script could access data while the vault is unlocked. Occlusion tolerance is not liveness detection and does not claim spoof resistance. Obtain consent and keep a human review path.</p></div>
          <div className="rounded-xl border border-line bg-surface/45 p-3"><h2 className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">Evaluation scope and access</h2><p className="mt-1.5 text-[9.5px] leading-relaxed text-ink-muted">The FAR, FRR and EER explorer is simulated. ISO/IEC 19795 informs biometric performance testing and reporting, but this project is not an ISO conformance test. Retraced aligns with the intent of UN SDG 10, reduced inequalities, as a student access project. No UN endorsement is implied.</p></div>
        </section>

        <nav aria-label="Retraced project routes" className="brief-screen-only mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint"><Link href="/studio?mode=live-test">Live test</Link><Link href="/lab">Forensic lab</Link><Link href="/security">Security</Link><Link href="/deck">12-slide deck</Link><Link href="/dashboard">Dashboard</Link></nav>
        <footer className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
          <div><p className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-faint">Open the live project</p><a href="https://retraced-nine.vercel.app/" className="mt-1 block font-mono text-[9px] text-scan">retraced-nine.vercel.app</a></div>
          <div className="flex items-center gap-2"><BriefQr /><p className="max-w-32 font-mono text-[8px] leading-relaxed text-ink-faint">Scan to open Retraced on your device.</p></div>
        </footer>
      </article>
    </main>
  );
}

function ArchitectureDiagram() {
  return <svg viewBox="0 0 480 108" role="img" aria-label="Architecture: reader to browser preprocessing to ONNX WASM inference to encrypted vault" className="h-auto w-full rounded-xl border border-line bg-canvas-deep/35 p-2">
    <g fill="none" stroke="var(--line-strong)" strokeWidth="1.5"><path d="M100 54h34m85 0h34m85 0h34"/><path d="m128 49 7 5-7 5m112-10 7 5-7 5m112-10 7 5-7 5"/></g>
    <g fontFamily="var(--font-mono)" textAnchor="middle"><rect x="8" y="22" width="92" height="64" rx="10" fill="var(--surface)" stroke="var(--line-strong)"/><text x="54" y="47" fill="var(--scan)" fontSize="10">USB READER</text><text x="54" y="64" fill="var(--ink-muted)" fontSize="8">local frame</text><rect x="134" y="22" width="85" height="64" rx="10" fill="var(--surface)" stroke="var(--line-strong)"/><text x="176" y="47" fill="var(--scan)" fontSize="10">CLAHE</text><text x="176" y="64" fill="var(--ink-muted)" fontSize="8">8 × 8, clip 2.0</text><rect x="253" y="22" width="85" height="64" rx="10" fill="var(--surface)" stroke="var(--line-strong)"/><text x="295" y="47" fill="var(--scan)" fontSize="10">ONNX WASM</text><text x="295" y="64" fill="var(--ink-muted)" fontSize="8">browser CPU</text><rect x="372" y="22" width="100" height="64" rx="10" fill="var(--surface)" stroke="var(--line-strong)"/><text x="422" y="47" fill="var(--good)" fontSize="10">AES-GCM</text><text x="422" y="64" fill="var(--ink-muted)" fontSize="8">ciphertext row</text></g>
  </svg>;
}
function Spec({ title, value, note }: { title: string; value: string; note: string }) { return <div className="rounded-xl border border-line bg-surface/45 p-2.5"><h3 className="font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">{title}</h3><p className="mt-1 font-display text-[12px] font-medium text-ink">{value}</p><p className="mt-1 text-[9px] leading-relaxed text-ink-muted">{note}</p></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div><dt className="text-[7px] uppercase text-ink-faint">{label}</dt><dd className="mt-0.5 text-[9px] tabular text-ink">{value}</dd></div>; }
