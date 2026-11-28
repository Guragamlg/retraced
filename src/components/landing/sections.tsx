"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  Cpu,
  Fingerprint,
  Gauge,
  Layers,
  LockKeyhole,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Waves,
} from "lucide-react";
import { Badge, Meter, SectionHeading } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Reveal, DrawnRule } from "@/components/motion/reveal";
import { GroupedBars, RocChart } from "@/components/charts/benchmark-charts";
import { QuickScanPreview } from "@/components/studio/quick-scan";
import { FALLBACK_METRICS, MODEL_LIST, type FallbackMetrics } from "@/lib/models";
import { PlainGuide } from "@/components/plain-guide";
import { PLAIN } from "@/lib/copy";
import { useCursorSpotlight } from "@/lib/hover";
import { cn, formatBytes } from "@/lib/utils";

/* ------------------------------------------------------------- bento grid */

const BENTO = [
  {
    id: "privacy",
    icon: LockKeyhole,
    title: "The image never leaves the tab",
    body: "Decoding, equalisation, tensor construction and inference all run against WebAssembly in this browser. There is no upload path in the code, so there is no image to breach.",
    span: "lg:col-span-7",
    accent: "scan" as const,
    detail: ["0 bytes uploaded", "no image column in Postgres", "cache API for weights only"],
  },
  {
    id: "clahe",
    icon: Waves,
    title: "Worn ridges get a second reading",
    body: "CLAHE tiles the print into eight by eight cells, clips each histogram at 2.0, then blends the mapping bilinearly. Dry, aged and manual labour worn prints recover the contrast that heat or paper steals.",
    span: "lg:col-span-5",
    accent: "seal" as const,
    detail: ["clip limit 2.0", "8 x 8 grid", "bilinear blend"],
  },
  {
    id: "consensus",
    icon: Boxes,
    title: "Two models, one verdict",
    body: "MobileNetV2 answers first. ResNet50 checks the same tensor. When they name the same subject you get a consensus match, and when they disagree the receipt says review required instead of hiding it.",
    span: "lg:col-span-5",
    accent: "scan" as const,
    detail: ["9.33 MB + 23.94 MB", "agreement badge", "side by side latency"],
  },
  {
    id: "barrier",
    icon: Cpu,
    title: "No reader, no GPU, no invoice",
    body: "A 9.33 MB quantized network finishes in about 8 ms on a normal laptop CPU. That removes the two costs that keep small institutions out of biometric verification: proprietary hardware and per-scan cloud billing.",
    span: "lg:col-span-7",
    accent: "seal" as const,
    detail: ["INT8 weights", "single thread WASM", "runs on a school Chromebook"],
  },
];

export function BentoArchitecture() {
  const spotlight = useCursorSpotlight();
  return (
    <section id="architecture" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
      <Reveal>
        <SectionHeading
          index="01"
          eyebrow="architecture"
          title={
            <>
              Four decisions that make the pipeline{" "}
              <span className="calligraphy text-[1.07em] leading-[0.9]">honest</span>.
            </>
          }
          description="Every claim below is a property of the code you can open, not a marketing line added afterwards."
        />
      </Reveal>

      <div className="mt-10 grid gap-4 lg:grid-cols-12">
        {BENTO.map((card, index) => {
          const Icon = card.icon;
          return (
            <Reveal
              key={card.id}
              delay={index * 0.06}
              className={cn("group", card.span)}
            >
              <article
                {...spotlight}
                className="card-surface spotlight top-light relative flex h-full flex-col overflow-hidden p-5 transition-colors duration-300 hover:border-line-strong"
              >
                <div
                  className={cn(
                    "absolute -right-16 -top-16 h-40 w-40 rounded-full blur-3xl transition-opacity duration-500 opacity-40 group-hover:opacity-70",
                    card.accent === "scan" ? "bg-scan/20" : "bg-seal/20",
                  )}
                  aria-hidden="true"
                />
                <div className="relative flex items-center gap-2">
                  <span
                    className={cn(
                      "spotlight-icon grid h-8 w-8 place-items-center rounded-lg border",
                      card.accent === "scan"
                        ? "border-scan/30 bg-scan/10 text-scan"
                        : "border-seal/30 bg-seal/10 text-seal",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-[15px] font-medium text-ink">{card.title}</h3>
                </div>
                <p className="relative mt-3 text-[13.5px] leading-relaxed text-ink-muted">
                  {card.body}
                </p>
                <div className="relative mt-auto flex flex-wrap gap-1.5 pt-4">
                  {card.detail.map((item) => (
                    <span
                      key={item}
                      className="rounded border border-line px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>

      <Reveal delay={0.12} className="mt-4">
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface/40 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-scan/30 bg-scan/10 text-scan">
              <Gauge className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-medium text-ink">Zero hardware barrier</p>
              <p className="font-mono text-[10.5px] text-ink-faint">
                9.33 MB model · ~8 ms CPU · no GPU rental · no scanner purchase
              </p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-4 font-mono text-[10.5px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Waves className="h-3.5 w-3.5 text-scan" />
              inclusion by design, CLAHE on by default
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-seal" />
              UN SDG 10.2 and 10.3
            </span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------- quick scan */

export function QuickScanSection() {
  return (
    <section id="try" className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8">
      <Reveal>
        <SectionHeading
          index="02"
          eyebrow="try it here"
          title="Drop a print on this page and watch it read."
          description="The same engine that powers the full workbench, embedded without a sign in. Samples are bundled so nobody has to find a fingerprint photo to test the claim."
        />
      </Reveal>
      <PlainGuide
        className="mt-6"
        eyebrow={PLAIN.landing.eyebrow}
        lead={PLAIN.landing.lead}
        steps={PLAIN.landing.steps}
      />
      <Reveal delay={0.08} className="mt-5">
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

  const sizeRows = [
    {
      label: "MobileNetV2",
      values: [
        { label: "INT8", value: mobile.int8SizeMb, color: "var(--scan)" },
      ],
    },
    {
      label: "ResNet50",
      values: [
        { label: "INT8", value: resnet.int8SizeMb, color: "var(--seal)" },
        { label: "FP32 baseline", value: resnet.fp32SizeMb, color: "var(--line-strong)" },
      ],
    },
  ];

  return (
    <section id="benchmarks" className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8">
      <Reveal>
        <SectionHeading
          index="03"
          eyebrow="ISO/IEC 19795 audit"
          title={
            <>
              The numbers behind the{" "}
              <span className="calligraphy text-[1.07em] leading-[0.9]">two engines</span>.
            </>
          }
          description="Accuracy on the full validation split, a 300 sample verification holdout, and the equal error rate for each model. Sizes are on disk after quantization."
        />
      </Reveal>

      <div className="mt-8 grid gap-4 lg:grid-cols-12">
        {MODEL_LIST.map((model, index) => {
          const row = index === 0 ? mobile : resnet;
          return (
            <Reveal key={model.id} delay={index * 0.06} className="lg:col-span-6">
              <div {...spotlight} className="card-surface spotlight top-light flex h-full flex-col p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="mono-label">{model.role}</p>
                    <h3 className="mt-1 font-display text-lg font-medium text-ink">
                      {model.name}
                    </h3>
                  </div>
                  <Badge tone={index === 0 ? "scan" : "seal"}>{model.quantization}</Badge>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">{model.blurb}</p>

                <dl className="mt-4 grid grid-cols-2 gap-2">
                  <Stat label="validation" value={`${(row.valAccuracy * 100).toFixed(1)}%`} />
                  <Stat label="300 sample holdout" value={`${(row.holdoutAccuracy * 100).toFixed(0)}%`} />
                  <Stat label="mean CPU latency" value={`${row.latencyMs.toFixed(1)} ms`} />
                  <Stat label="equal error rate" value={`${(row.eer * 100).toFixed(2)}%`} />
                  <Stat label="weights on disk" value={`${row.int8SizeMb.toFixed(2)} MB`} />
                  <Stat label="parameters" value={model.params} />
                </dl>
              </div>
            </Reveal>
          );
        })}

        <Reveal delay={0.1} className="lg:col-span-7">
          <div {...spotlight} className="card-surface spotlight top-light h-full p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label">receiver operating characteristic</p>
              <span className="font-mono text-[10px] text-ink-faint">
                {report.source === "report" ? "live report" : "verified notebook"}
              </span>
            </div>
            <RocChart
              className="mt-3"
              series={[
                { id: "mobilenet", label: "MobileNetV2", color: "var(--scan)", points: mobile.roc },
                { id: "resnet", label: "ResNet50", color: "var(--seal)", points: resnet.roc },
              ]}
            />
            <div className="mt-2 flex flex-wrap items-center gap-4 font-mono text-[10.5px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-4 rounded-full bg-scan" />
                MobileNetV2, AUC {mobile.auc.toFixed(4)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-4 rounded-full bg-seal" />
                ResNet50, AUC {resnet.auc.toFixed(4)}
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.14} className="lg:col-span-5">
          <div {...spotlight} className="card-surface spotlight top-light flex h-full flex-col p-5">
            <p className="mono-label">fp32 to int8 compression</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
              Static QDQ quantization cuts ResNet50 from{" "}
              {resnet.fp32SizeMb.toFixed(2)} MB to {resnet.int8SizeMb.toFixed(2)} MB, a{" "}
              {resnet.compressionRatio.toFixed(1)}x reduction, while accuracy on the
              holdout holds at {(resnet.holdoutAccuracy * 100).toFixed(0)}%.
            </p>
            <GroupedBars
              className="mt-4"
              rows={sizeRows}
              unit=" MB"
              format={(value) => value.toFixed(2)}
            />
            <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
              <Stat label="float baseline" value={`${formatBytes(resnet.fp32SizeMb * 1024 * 1024)}`} />
              <Stat label="int8 shipped" value={`${formatBytes(resnet.int8SizeMb * 1024 * 1024)}`} />
            </div>
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.1} className="mt-4">
        <p className="font-mono text-[10.5px] leading-relaxed text-ink-faint">
          {report.note} Report generated {report.generatedAt}. Latency measured on the
          reference laptop CPU with a single WASM thread, cold cache excluded.
        </p>
      </Reveal>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-canvas-deep/40 px-2.5 py-2">
      <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
        {label}
      </dt>
      <dd className="mt-0.5 font-mono text-[13px] tabular text-ink">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------ convert band */

export function ConversionBand() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-2xl border border-line bg-surface/50 p-8 sm:p-12">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.55]"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(38rem 22rem at 85% 10%, var(--mesh-a), transparent 65%), radial-gradient(30rem 20rem at 10% 90%, var(--mesh-b), transparent 68%)",
            }}
          />
          <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <Badge tone="seal" className="mb-4">
                <ShieldCheck className="h-3 w-3" />
                ready when you are
              </Badge>
              <h2 className="max-w-xl text-[clamp(1.7rem,3vw,2.4rem)] font-semibold leading-[1.08] text-ink">
                Run a verification, keep the receipt, and leave with a{" "}
                <span className="calligraphy text-[1.07em] leading-[0.9]">hash</span>.
              </h2>
              <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-ink-muted">
                An account adds the audit ledger, the subject directory, and exports.
                Scanning does not need one, and never has.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 lg:col-span-5 lg:items-end">
              <Button asChild size="lg" variant="scan" className="sweep group w-full sm:w-auto">
                <Link href="/studio">
                  Launch live scanner
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="sweep w-full sm:w-auto">
                <Link href="/signup">Create a lab account</Link>
              </Button>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                google, microsoft, or email
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------- how it runs */

export function PipelineStrip() {
  const reduce = useReducedMotion();
  const steps = [
    { icon: ScanEye, label: "capture", note: "grayscale 0 to 255" },
    { icon: Waves, label: "clahe", note: "8 x 8, clip 2.0" },
    { icon: Layers, label: "tensor", note: "NHWC float32 / 255" },
    { icon: Cpu, label: "inference", note: "WASM, single thread" },
    { icon: BadgeCheck, label: "seal", note: "hash and receipt" },
  ];

  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <div className="rounded-xl border border-line bg-surface/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="mono-label">the run, in order</p>
          <p className="font-mono text-[10px] text-ink-faint">all five steps inside your browser</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.label}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10%" }}
                transition={{ duration: reduce ? 0 : 0.5, delay: index * 0.07 }}
                className="relative flex items-center gap-2.5 rounded-lg border border-line bg-canvas-deep/40 px-2.5 py-2"
              >
                <span className="grid h-7 w-7 place-items-center rounded-md border border-scan/25 bg-scan/10 text-scan">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] text-ink">{step.label}</p>
                  <p className="truncate font-mono text-[9.5px] text-ink-faint">{step.note}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------- institutional band */

export function InstitutionalBand() {
  const spotlight = useCursorSpotlight();
  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <div className="grid gap-4 md:grid-cols-3">
        <Reveal className="md:col-span-2">
          <div {...spotlight} className="card-surface spotlight top-light h-full p-5">
            <div className="flex items-center gap-2">
              <Fingerprint className="h-4 w-4 text-scan" />
              <p className="mono-label">why this exists</p>
            </div>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink">
              Retraced started as a question in a school lab: if the model is small enough,
              why does verification need a server at all? Two quantized networks later, the
              answer is that it does not. The print stays on the device, the log stays with
              the institution, and the cost of a scan drops to the cost of electricity.
            </p>
            <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
              Built by students at GEMS Millennium School, Sharjah, with the same
              preprocessing the models were trained on: grayscale, CLAHE, replicated
              channels, scaled to 1.0. Nothing here is a mock.
            </p>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div {...spotlight} className="card-surface spotlight top-light flex h-full flex-col justify-between p-5">
            <div>
              <p className="mono-label">institutional provenance</p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
                Verified via Edge Biometrics Lab, GEMS Millennium School, Sharjah.
                Established 2010.
              </p>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10.5px] text-ink-faint">
                <span>vector crest, drawn in the page</span>
                <BadgeCheck className="h-3.5 w-3.5 text-scan" />
              </div>
              <Meter value={100} tone="scan" />
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
                no raster asset, sharp at any density, four themes
              </p>
            </div>
          </div>
        </Reveal>
      </div>
      <DrawnRule className="mt-10" />
    </section>
  );
}
