"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, ShieldCheck } from "lucide-react";
import { useScanner } from "@/hooks/use-scanner";
import { CapturePanel } from "@/components/studio/capture-panel";
import { EnginePanel, ControlPanel } from "@/components/studio/engine-panel";
import { ResultsPanel, ConsensusCompare } from "@/components/studio/results-panel";
import { ClaheCompare } from "@/components/studio/clahe-slider";
import { VerificationReceipt } from "@/components/studio/verification-receipt";
import { InclusionPanel } from "@/components/studio/inclusion-panel";
import { Badge, Meter } from "@/components/ui/misc";
import { PlainGuide } from "@/components/plain-guide";
import { useCopy } from "@/components/theme/language-provider";
import { PLAIN } from "@/lib/copy";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/components/ui/toast";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn, formatBytes } from "@/lib/utils";

export function StudioWorkspace() {
  const scanner = useScanner();
  const { user } = useAuth();
  const { simple } = useCopy();
  const { toast } = useToast();
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [latencyHistory, setLatencyHistory] = React.useState<number[]>([]);

  React.useEffect(() => {
    if (scanner.record) {
      setLatencyHistory((current) => [...current.slice(-19), scanner.record!.inferenceMs]);
      setSaved(false);
    }
  }, [scanner.record]);

  async function handleRun() {
    const record = await scanner.run();
    if (record) {
      toast({
        title: record.status === "verified" ? "Verification complete" : "Below threshold",
        description: `${record.predictedSubject} at ${(record.confidence * 100).toFixed(2)}%, ${record.inferenceMs.toFixed(1)} ms on device.`,
        tone: record.status === "verified" ? "success" : "info",
      });
    }
  }

  async function handleSave() {
    if (!scanner.record) return;
    if (!user) {
      toast({
        title: "Sign in to save",
        description: "The audit ledger needs an account. The receipt still exports without one.",
        tone: "info",
      });
      return;
    }
    if (!isSupabaseConfigured()) {
      toast({ title: "Supabase is not configured", tone: "error" });
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("scan_logs").insert({
        user_id: user.id,
        model_used: scanner.record.mode,
        predicted_subject: scanner.record.predictedSubject,
        confidence: Number(scanner.record.confidence.toFixed(4)),
        top_k: scanner.record.topK,
        inference_ms: Number(scanner.record.inferenceMs.toFixed(3)),
        clahe_enabled: scanner.record.claheEnabled,
        threshold_used: Number((scanner.record.threshold * 100).toFixed(2)),
        status: scanner.record.status,
      });
      if (error) throw error;
      setSaved(true);
      toast({
        title: "Logged to the ledger",
        description: "No image was stored. Only the decision and its timing.",
        tone: "success",
      });
    } catch (caught) {
      toast({
        title: "Could not save the row",
        description: caught instanceof Error ? caught.message : "Unknown storage error.",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-16 pt-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-ink-faint transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.1rem)] font-semibold text-ink">
            {simple ? (
              <>
                Check a fingerprint,{" "}
                <span className="calligraphy text-[1.08em] leading-[0.9]">step by step</span>
              </>
            ) : (
              "Biometric workbench"
            )}
          </h1>
          <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-ink-muted">
            {simple
              ? "Pick a print, clean up the faded lines, then see who it matches. Nothing you pick is uploaded."
              : "Two quantized networks, CLAHE preprocessing and a printable dossier. Every byte of pixel data is processed in this tab."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="scan">
            <ShieldCheck className="h-3 w-3" />
            0 bytes uploaded
          </Badge>
          <Badge tone={scanner.assets?.models.mobilenet_v2.available ? "good" : "warn"}>
            {scanner.assets?.models.mobilenet_v2.available ? "weights live" : "awaiting weights"}
          </Badge>
          <Link
            href="/#benchmarks"
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted transition-colors hover:text-ink"
          >
            <BookOpen className="h-3 w-3" />
            benchmarks
          </Link>
        </div>
      </div>

      <PlainGuide
        className="mt-5"
        eyebrow={PLAIN.studio.eyebrow}
        lead={PLAIN.studio.lead}
        steps={PLAIN.studio.steps}
      />

      <div className={cn("grid gap-4 xl:grid-cols-12", simple ? "mt-4" : "mt-6")}>
        {/* Left column, capture */}
        <div className="space-y-4 xl:col-span-3">
          <section className="card-surface top-light p-3.5">
            <p className="mono-label mb-2.5">
              {simple ? "Step 1, the picture" : "capture source"}
            </p>
            <CapturePanel scanner={scanner} />
          </section>

          <section className="card-surface top-light p-3.5">
            <EnginePanel scanner={scanner} />
            {simple ? (
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink-muted">
                {PLAIN.studio.guideLabels.modeHint}
              </p>
            ) : null}
          </section>
        </div>

        {/* Centre, preview and controls */}
        <div className="space-y-4 xl:col-span-5">
          <section className="card-surface top-light p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="mono-label">
                {simple ? "Step 2, clean up the lines" : "preprocessing preview"}
              </p>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                  clahe
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={scanner.claheEnabled}
                  onClick={() => scanner.setClaheEnabled(!scanner.claheEnabled)}
                  className={cn(
                    "sweep relative h-5 w-9 rounded-full border transition-colors",
                    scanner.claheEnabled
                      ? "border-scan/60 bg-scan/30"
                      : "border-line bg-surface-hover",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 h-3.5 w-3.5 rounded-full transition-transform",
                      scanner.claheEnabled
                        ? "translate-x-[1.1rem] bg-scan"
                        : "translate-x-0.5 bg-ink-faint",
                    )}
                  />
                </button>
              </div>
            </div>
            <ClaheCompare
              raw={scanner.cropped}
              enhanced={scanner.enhanced}
              enabled={scanner.claheEnabled}
            />

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <MiniStat
                label="source"
                value={scanner.cropped ? `${scanner.cropped.width}px` : "n/a"}
              />
              <MiniStat
                label="mean raw"
                value={scanner.stats ? scanner.stats.raw.mean.toFixed(1) : "n/a"}
              />
              <MiniStat
                label="mean clahe"
                value={scanner.stats?.enhanced ? scanner.stats.enhanced.mean.toFixed(1) : "n/a"}
              />
              <MiniStat
                label="std dev"
                value={
                  scanner.stats?.enhanced ? scanner.stats.enhanced.stdDev.toFixed(1) : "n/a"
                }
              />
            </div>

            <div className="mt-3 rounded-lg border border-line bg-canvas-deep/40 p-2.5">
              <p className="mono-label">tensor contract</p>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-ink">
                shape [1, H, W, 3] float32 · grayscale replicated · divide 255
              </p>
              <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-ink-faint">
                ImageNet mean and standard deviation plus softmax are baked into the ONNX graph,
                so nothing is re-applied here. Output tensor is read from{" "}
                <span className="text-ink-muted">probabilities</span>, falling back to a local
                softmax over{" "}
                <span className="text-ink-muted">logits</span>.
              </p>
            </div>
          </section>

          <section className="card-surface top-light p-3.5">
            <ControlPanel
              scanner={scanner}
              onRun={handleRun}
              onSave={handleSave}
              saving={saving}
              canSave={Boolean(scanner.record)}
              signedIn={Boolean(user)}
            />
            {scanner.error ? (
              <p className="mt-3 rounded-lg border border-warn/40 bg-warn/10 p-2.5 font-mono text-[10.5px] leading-relaxed text-warn">
                {scanner.error}
              </p>
            ) : null}
            {saved ? (
              <p className="mt-3 rounded-lg border border-good/40 bg-good/10 p-2.5 font-mono text-[10.5px] leading-relaxed text-good">
                Row written to scan_logs.{" "}
                <Link href="/dashboard" className="underline underline-offset-2">
                  Open the ledger
                </Link>
              </p>
            ) : null}
          </section>

          <InclusionPanel scanner={scanner} />
        </div>

        {/* Right column, results */}
        <div className="space-y-4 xl:col-span-4">
          <section className="card-surface top-light p-3.5">
            <p className="mono-label mb-2.5">
              {simple ? "Step 3, who it matches" : "live results"}
            </p>
            <ResultsPanel
              record={scanner.record}
              busy={scanner.busy}
              elapsed={scanner.elapsed}
              threshold={scanner.threshold}
              latencyHistory={latencyHistory}
            />
            {scanner.record ? (
              <div className="mt-3">
                <ConsensusCompare record={scanner.record} />
              </div>
            ) : null}
          </section>

          {scanner.record ? (
            <section className="no-print">
              <VerificationReceipt record={scanner.record} />
            </section>
          ) : null}
        </div>
      </div>

      {scanner.assets && !scanner.assets.models.resnet50.available ? (
        <div className="mt-5 rounded-xl border border-line bg-surface/40 p-4">
          <p className="text-[13px] text-ink">
            The bucket is still empty. Upload these four files to{" "}
            <span className="font-mono text-[12px] text-scan">
              {scanner.assets.bucket}
            </span>{" "}
            in Supabase Storage and the engines start automatically:
          </p>
          {simple ? (
            <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
              {PLAIN.studio.awaiting.body}
            </p>
          ) : (
            <ul className="mt-2 grid gap-1 font-mono text-[11px] text-ink-muted sm:grid-cols-2">
              <li>light_model_q.onnx · 9.33 MB</li>
              <li>heavy_model_q.onnx · 23.94 MB</li>
              <li>label_map.json · index to subject</li>
              <li>ppt_metrics_report.json · optional</li>
            </ul>
          )}
          <p className="mt-2 font-mono text-[10px] text-ink-faint">
            Bucket size limit {formatBytes(104857600, 0)}, public read, authenticated write.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-canvas-deep/40 px-2 py-1.5">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">{label}</p>
      <p className="font-mono text-[11.5px] tabular text-ink">{value}</p>
    </div>
  );
}

export function StudioMeter({ value }: { value: number }) {
  return <Meter value={value} />;
}
