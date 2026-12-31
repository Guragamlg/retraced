"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Cpu, Fingerprint, Gauge, Layers, LockKeyhole, ScanEye, ShieldCheck, Waves } from "lucide-react";
import { Badge, SectionHeading } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Reveal, DrawnRule } from "@/components/motion/reveal";
import { GroupedBars, RocChart } from "@/components/charts/benchmark-charts";
import { QuickScanPreview } from "@/components/studio/quick-scan";
import { BriefQr } from "@/components/brief/brief-qr";
import { FALLBACK_METRICS, MODEL_LIST, type FallbackMetrics } from "@/lib/models";
import { useCursorSpotlight } from "@/lib/hover";
import { cn, formatBytes } from "@/lib/utils";

/* ------------------------------------------------------------- restored optical pipeline */

const PIPELINE = [
  { icon: ScanEye, label: "capture", note: "one frame from the reader" },
  { icon: Waves, label: "clahe", note: "8 x 8, clip 2.0" },
  { icon: Layers, label: "tensor", note: "NHWC float32 / 255" },
  { icon: Cpu, label: "inference", note: "WASM, single thread" },
  { icon: ShieldCheck, label: "seal", note: "hash and receipt" },
];

export function OriginalPipelineStrip() {
  return (
    <section className="mx-auto max-w-7xl px-5 pt-10 sm:px-8">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {PIPELINE.map((step, index) => {
          const Icon = step.icon;
          return (
            <li
              key={step.label}
              className="flex items-center gap-2.5 rounded-lg border border-line bg-surface/30 px-2.5 py-2"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-scan/25 bg-scan/10 text-scan">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] text-ink">
                  <span className="mr-1.5 font-mono text-[9px] text-ink-faint">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {step.label}
                </p>
                <p className="truncate font-mono text-[9px] text-ink-faint">{step.note}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------- claims */

const CLAIMS = [
  {
    id: "privacy",
    icon: LockKeyhole,
    title: "The print never leaves the tab",
    body: "Decoding, equalisation, tensor construction and inference all run in this browser. There is no upload path in the code, so there is no image to breach.",
    accent: "scan" as const,
  },
  {
    id: "clahe",
    icon: Waves,
    title: "Worn ridges get a second reading",
    body: "CLAHE tiles the print into eight by eight cells, clips each histogram at 2.0, then blends the mapping. Dry and aged prints recover the contrast paper steals.",
    accent: "seal" as const,
  },
  {
    id: "consensus",
    icon: Fingerprint,
    title: "Two models, one verdict",
    body: "MobileNetV2 answers first. ResNet50 checks the same tensor. When they name the same subject you get a consensus match, and when they disagree the receipt says review required.",
    accent: "scan" as const,
  },
  {
    id: "barrier",
    icon: Cpu,
    title: "No GPU, no licence, no invoice",
    body: "A 9.33 MB quantized network finishes in about 8 ms on a laptop CPU. Any reader that plugs in is enough, and nothing is billed per scan.",
    accent: "seal" as const,
  },
];

export function BentoArchitecture() {
  const spotlight = useCursorSpotlight();
  return (
    <section id="architecture" className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="how it works"
          title={
            <>
              Four decisions that make the pipeline{" "}
              <span className="calligraphy text-[1.07em] leading-[0.9]">honest</span>.
            </>
          }
          description="Each one is a property of the code you can open, not a line added afterwards."
        />
      </Reveal>

      <div className="mt-8 grid gap-3 md:grid-cols-2">
        {CLAIMS.map((claim, index) => {
          const Icon = claim.icon;
          return (
            <Reveal key={claim.id} delay={index * 0.05}>
              <article
                {...spotlight}
                className="card-surface spotlight top-light flex h-full gap-3 p-4 transition-colors duration-300 hover:border-line-strong"
              >
                <span
                  className={cn(
                    "spotlight-icon mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border",
                    claim.accent === "scan"
                      ? "border-scan/30 bg-scan/10 text-scan"
                      : "border-seal/30 bg-seal/10 text-seal",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[14.5px] font-medium text-ink">{claim.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{claim.body}</p>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- try it */

export function QuickScanSection() {
  return (
    <section id="try" className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="try it here"
          title="Drop a print on this page and watch it read."
          description="The same engine as the full scanner, without a sign in. Bundled prints are there so nobody has to find a fingerprint photo to check the claim."
        />
      </Reveal>
      <Reveal delay={0.06} className="mt-6">
        <QuickScanPreview />
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------- benchmarks */

export function BenchmarkSection({ metrics }: { metrics?: FallbackMetrics }) {
  const spotlight = useCursorSpotlight();
  const report = metrics ?? FALLBACK_METRICS;
  const [mobile, resnet] = report.models;
  const [open, setOpen] = React.useState(false);

  const sizeRows = [
    {
      label: "MobileNetV2",
      values: [{ label: "INT8", value: mobile.int8SizeMb, color: "var(--scan)" }],
    },
    {
      label: "ResNet50",
      values: [
        { label: "INT8", value: resnet.int8SizeMb, color: "var(--seal)" },
        { label: "FP32", value: resnet.fp32SizeMb, color: "var(--line-strong)" },
      ],
    },
  ];

  return (
    <section id="benchmarks" className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="measured, not claimed"
          title={
            <>
              The numbers behind the{" "}
              <span className="calligraphy text-[1.07em] leading-[0.9]">two engines</span>.
            </>
          }
          description="Validation accuracy, a three hundred print holdout, and the equal error rate for each model."
        />
      </Reveal>

      <div className="mt-8 grid gap-3 md:grid-cols-2">
        {MODEL_LIST.map((model, index) => {
          const row = index === 0 ? mobile : resnet;
          return (
            <Reveal key={model.id} delay={index * 0.05}>
              <div {...spotlight} className="card-surface spotlight top-light h-full p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-[15px] font-medium text-ink">{model.name}</h3>
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                      {model.role} · {model.quantization}
                    </p>
                  </div>
                  <Badge tone={index === 0 ? "scan" : "seal"}>{model.sizeLabel}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2">
                  <Stat label="validation" value={`${(row.valAccuracy * 100).toFixed(1)}%`} />
                  <Stat label="holdout" value={`${(row.holdoutAccuracy * 100).toFixed(0)}%`} />
                  <Stat label="latency" value={`${row.latencyMs.toFixed(1)} ms`} />
                  <Stat label="equal error" value={`${(row.eer * 100).toFixed(2)}%`} />
                  <Stat label="AUC" value={row.auc.toFixed(4)} />
                  <Stat label="parameters" value={model.params} />
                </dl>
              </div>
            </Reveal>
          );
        })}
      </div>

      <Reveal delay={0.08} className="mt-3">
        <div {...spotlight} className="card-surface spotlight top-light p-4">
          <div className="flex items-center justify-between">
            <p className="mono-label">receiver operating characteristic</p>
            <span className="font-mono text-[9.5px] text-ink-faint">
              {report.source === "report" ? "live report" : "verified notebook"}
            </span>
          </div>
          <RocChart
            className="mt-2"
            series={[
              { id: "mobilenet", label: "MobileNetV2", color: "var(--scan)", points: mobile.roc },
              { id: "resnet", label: "ResNet50", color: "var(--seal)", points: resnet.roc },
            ]}
          />
          <div className="mt-1 flex flex-wrap items-center gap-4 font-mono text-[10px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded-full bg-scan" />
              MobileNetV2, AUC {mobile.auc.toFixed(4)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded-full bg-seal" />
              ResNet50, AUC {resnet.auc.toFixed(4)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink"
          >
            {open ? "hide the size table" : "how the weights were compressed"}
            <ArrowRight className={cn("h-3 w-3 transition-transform", open && "rotate-90")} />
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <p className="mt-2 text-[12.5px] leading-relaxed text-ink-muted">
                Static QDQ quantization cuts ResNet50 from {resnet.fp32SizeMb.toFixed(2)} MB to{" "}
                {resnet.int8SizeMb.toFixed(2)} MB, a {resnet.compressionRatio.toFixed(1)}x
                reduction, while accuracy on the holdout holds at{" "}
                {(resnet.holdoutAccuracy * 100).toFixed(0)}%.
              </p>
              <GroupedBars className="mt-3" rows={sizeRows} unit=" MB" format={(value) => value.toFixed(2)} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Stat label="float baseline" value={formatBytes(resnet.fp32SizeMb * 1024 * 1024)} />
                <Stat label="int8 shipped" value={formatBytes(resnet.int8SizeMb * 1024 * 1024)} />
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.1} className="mt-3">
        <p className="font-mono text-[10px] leading-relaxed text-ink-faint">
          {report.note} Latency measured on the reference laptop CPU with a single WASM thread.
        </p>
      </Reveal>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-canvas-deep/40 px-2 py-1.5">
      <dt className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">{label}</dt>
      <dd className="mt-0.5 font-mono text-[12px] tabular text-ink">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------- closing */

export function ConversionBand() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Reveal>
        <div className="card-surface top-light relative overflow-hidden p-7 sm:p-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(34rem 20rem at 88% 8%, var(--mesh-a), transparent 65%), radial-gradient(26rem 18rem at 8% 92%, var(--mesh-b), transparent 68%)",
            }}
          />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <Badge tone="seal" className="mb-3">
                <ShieldCheck className="h-3 w-3" />
                ready when you are
              </Badge>
              <h2 className="text-[clamp(1.5rem,3vw,2.2rem)] font-semibold leading-[1.1] text-ink">
                Scan a finger, keep the receipt, leave with a{" "}
                <span className="calligraphy text-[1.07em] leading-[0.9]">hash</span>.
              </h2>
              <p className="mt-2.5 max-w-lg text-[13.5px] leading-relaxed text-ink-muted">
                An account adds the audit ledger, the subject directory and exports. Scanning does
                not need one, and never has.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-[auto_auto] sm:items-center">
              <div className="flex flex-col gap-2">
                <Button asChild size="lg" variant="scan" className="sweep group w-full sm:w-auto">
                  <Link href="/studio?mode=live-test">Launch Live Judge Test<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="sweep w-full sm:w-auto"><Link href="/lab">Open Forensic Lab</Link></Button>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint"><Link className="hover:text-ink" href="/security">Security</Link><Link className="hover:text-ink" href="/deck">Pitch deck</Link><Link className="hover:text-ink" href="/brief">Judge brief</Link></div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">google, microsoft, or email</p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-surface/55 p-2"><BriefQr /><span className="max-w-20 font-mono text-[8px] uppercase leading-relaxed text-ink-faint">Scan for the live project</span></div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------- provenance */

export function InstitutionalBand() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
      <Reveal>
        <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="mono-label">why this exists</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink">
              Retraced started as a question in a school lab: if the model is small enough, why does
              verification need a server at all? Two quantized networks later, the answer is that it
              does not. The print stays on the device, the log stays with the institution, and the
              cost of a scan drops to the cost of electricity.
            </p>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
              Edge Biometrics Lab
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">
              GEMS Millennium School
              <br />
              Sharjah, established 2010
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-scan">
              <Gauge className="h-3 w-3" />
              vector crest, four themes
            </p>
          </div>
        </div>
      </Reveal>
      <DrawnRule className="mt-8" />
    </section>
  );
}
