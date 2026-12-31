"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { ArrowLeft, BookOpen, Fingerprint, ShieldCheck } from "lucide-react";
import { useScanner } from "@/hooks/use-scanner";
import { CapturePanel } from "@/components/studio/capture-panel";
import { EnginePanel, ControlPanel } from "@/components/studio/engine-panel";
import { ResultsPanel, ConsensusCompare } from "@/components/studio/results-panel";
import { ClaheCompare } from "@/components/studio/clahe-slider";
import { VerificationReceipt } from "@/components/studio/verification-receipt";
import { OcclusionSurvivalCurve } from "@/components/studio/occlusion-survival-curve";
import { LiveTestMode } from "@/components/studio/live-test-mode";
import { OpticalXray } from "@/components/studio/optical-xray";
import { HandReveal } from "@/components/studio/hand-reveal";
import { Badge, Meter } from "@/components/ui/misc";
import { PlainGuide } from "@/components/plain-guide";
import { useCopy } from "@/components/theme/language-provider";
import { PLAIN } from "@/lib/copy";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/components/ui/toast";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { BriefQr } from "@/components/brief/brief-qr";
import { TenFingerEnrollment } from "@/components/studio/ten-finger-enrollment";
import { QualityRadar } from "@/components/studio/quality-radar";
import { OpticalInspection } from "@/components/optical-inspection";

/**
 * The scanner, in three stages rather than three columns.
 *
 * A first-time operator only has to answer one question at a time: what am I
 * scanning, how clean is the print, who does it match. Advanced panels sit
 * behind a disclosure so the default screen stays calm.
 */
const STAGES = [
  { id: "capture", label: "Scan", hint: "reader or file" },
  { id: "prepare", label: "Reveal", hint: "watch the print land" },
  { id: "verify", label: "Verify", hint: "engine and verdict" },
] as const;

export function StudioWorkspace({ initialLiveTestMode = false }: { initialLiveTestMode?: boolean }) {
  const scanner = useScanner();
  const { user } = useAuth();
  const { simple } = useCopy();
  const { toast } = useToast();
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [latencyHistory, setLatencyHistory] = React.useState<number[]>([]);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [showXray, setShowXray] = React.useState(false);
  const [liveTestMode, setLiveTestMode] = React.useState(initialLiveTestMode);
  const [qrOpen, setQrOpen] = React.useState(false);

  React.useEffect(() => {
    const syncMode = () => setLiveTestMode(new URLSearchParams(window.location.search).get("mode") === "live-test");
    syncMode();
    window.addEventListener("popstate", syncMode);
    return () => window.removeEventListener("popstate", syncMode);
  }, []);

  const selectStudioMode = React.useCallback((live: boolean) => {
    setLiveTestMode(live);
    const next = new URL(window.location.href);
    if (live) next.searchParams.set("mode", "live-test");
    else next.searchParams.delete("mode");
    window.history.pushState({}, "", `${next.pathname}${next.search}${next.hash}`);
  }, []);

  React.useEffect(() => {
    if (scanner.record) {
      setLatencyHistory((current) => [...current.slice(-19), scanner.record!.inferenceMs]);
      setSaved(false);
    }
  }, [scanner.record]);

  const stage = !scanner.source ? 0 : scanner.record ? 2 : 1;

  async function handleRun() {
    const pending = scanner.requestRun();
    if (!pending) return;
    const record = await pending;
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

  if (liveTestMode) return <LiveTestMode onExit={() => selectStudioMode(false)} />;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/35 p-1.5" role="group" aria-label="Studio mode">
        <button type="button" aria-pressed={!liveTestMode} onClick={() => selectStudioMode(false)} className={cn("min-h-11 flex-1 rounded-lg px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan", !liveTestMode ? "bg-surface-raised text-ink shadow-sm" : "text-ink-faint hover:text-ink")}>Full Workbench</button>
        <button type="button" aria-pressed={liveTestMode} onClick={() => selectStudioMode(true)} className={cn("min-h-11 flex-1 rounded-lg px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan", liveTestMode ? "bg-scan/15 text-scan shadow-sm" : "text-ink-faint hover:text-ink")}>Live Test</button>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-ink-faint transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
          <h1 className="mt-2 font-display text-[clamp(1.5rem,2.4vw,1.95rem)] font-semibold text-ink">
            {simple ? (
              <>
                Check a fingerprint,{" "}
                <span className="calligraphy text-[1.08em] leading-[0.9]">one at a time</span>
              </>
            ) : (
              "Scan one finger"
            )}
          </h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink-muted">
            {simple
              ? "Put a finger on the reader. The print appears on the hand, then the page says who it matches."
              : "The reader streams one frame per press. The print draws itself onto the hand, then both models answer on this device."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-scan">
            <ShieldCheck className="h-3 w-3" />
            nothing uploaded
          </span>
          <Link
            href="/#benchmarks"
            className="inline-flex min-h-11 items-center gap-1 px-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink"
          >
            <BookOpen className="h-3 w-3" />
            numbers
          </Link>
          <Dialog.Root open={qrOpen} onOpenChange={setQrOpen}>
            <Dialog.Trigger asChild><button type="button" className="min-h-11 rounded-full border border-line px-3 font-mono text-[9px] uppercase tracking-wider text-ink-muted hover:text-ink">Share QR</button></Dialog.Trigger>
            <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[80] bg-black/55" /><Dialog.Content className="optical-aperture fixed left-1/2 top-1/2 z-[81] w-[min(90vw,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line-strong bg-surface p-5 text-center shadow-xl"><Dialog.Title className="font-display text-xl text-ink">Open Retraced on another device</Dialog.Title><Dialog.Description className="mt-2 text-xs leading-relaxed text-ink-muted">Scan the project QR code to view the live brief and lab overview.</Dialog.Description><div className="mx-auto mt-4 w-fit rounded-xl bg-white p-2"><BriefQr /></div><Dialog.Close asChild><button type="button" className="mt-4 min-h-11 rounded-full border border-line px-4 font-mono text-[9px] uppercase tracking-wider text-ink">Close</button></Dialog.Close></Dialog.Content></Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>

      {/* Stage rail: the whole page in three words. */}
      <ol className="mt-5 flex items-center gap-1.5">
        {STAGES.map((item, index) => {
          const active = index === stage;
          const done = index < stage;
          return (
            <li key={item.id} className="flex flex-1 items-center gap-1.5">
              <div
                className={cn(
                  "flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors",
                  active
                    ? "border-scan/50 bg-scan/[0.07]"
                    : done
                      ? "border-line bg-surface/40"
                      : "border-line/60 bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "grid h-5 w-5 shrink-0 place-items-center rounded-full border font-mono text-[10px] tabular",
                    active
                      ? "border-scan/60 bg-scan/15 text-scan"
                      : done
                        ? "border-good/40 bg-good/10 text-good"
                        : "border-line text-ink-faint",
                  )}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block truncate text-[12px]",
                      active ? "text-ink" : "text-ink-muted",
                    )}
                  >
                    {item.label}
                  </span>
                  <span className="hidden truncate font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint sm:block">
                    {item.hint}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {simple ? (
        <PlainGuide
          className="mt-4"
          eyebrow={PLAIN.studio.eyebrow}
          lead={PLAIN.studio.lead}
          steps={PLAIN.studio.steps}
          defaultOpen={false}
        />
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        {/* Stage one: the reader, and the hand it fills. */}
        <section className="card-surface top-light order-2 p-3.5 lg:order-1 lg:col-span-4">
          <p className="mono-label mb-2.5">source</p>
          <CapturePanel scanner={scanner} />
        </section>

        <section className="card-surface top-light order-1 flex flex-col p-3.5 lg:order-2 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="mono-label">the hand</p>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
              {scanner.origin === "reader" ? "live reader" : scanner.source ? "file" : "waiting"}
            </span>
          </div>
          <div className="mx-auto w-full max-w-[290px] flex-1 sm:max-w-[320px] lg:max-w-[262px]">
            <HandReveal
              gray={scanner.cropped}
              phase={scanner.reveal}
              onSettled={scanner.settle}
              label={
                scanner.reveal === "empty"
                  ? "waiting for a print"
                  : scanner.reveal === "scanning"
                    ? "reading ridges"
                    : `${scanner.cropped?.width ?? 0} px square`
              }
            />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <MiniStat label="mean" value={scanner.stats ? scanner.stats.raw.mean.toFixed(0) : "n/a"} />
            <MiniStat
              label="clahe"
              value={scanner.stats?.enhanced ? scanner.stats.enhanced.mean.toFixed(0) : "n/a"}
            />
            <MiniStat
              label="ridges"
              value={scanner.stats?.enhanced ? scanner.stats.enhanced.stdDev.toFixed(0) : "n/a"}
            />
          </div>
        </section>

        {/* Stage two: the verdict. */}
        <section className="card-surface top-light order-3 p-3.5 lg:col-span-4">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="mono-label">verdict</p>
            {scanner.record ? (
              <Badge tone={scanner.record.status === "verified" ? "good" : "warn"}>
                {scanner.record.status === "verified" ? "verified" : "below threshold"}
              </Badge>
            ) : (
              <Badge>idle</Badge>
            )}
          </div>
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
      </div>

      {/* The action bar. Two controls, always in the same place. */}
      <div className="mt-4 flex flex-col gap-2 rounded-xl border border-line bg-surface/40 p-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-scan/30 bg-scan/10 text-scan">
            <Fingerprint className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] text-ink">
              {scanner.record
                ? `${scanner.record.predictedSubject} at ${(scanner.record.confidence * 100).toFixed(1)}%`
                : scanner.source
                  ? "Capture ready. Run the engines when you are."
                  : "No capture yet."}
            </p>
            <p className="font-mono text-[9.5px] text-ink-faint">
              {scanner.record
                ? `${scanner.record.mode.replace("_", ".")} · ${scanner.record.inferenceMs.toFixed(1)} ms · threshold ${(scanner.threshold * 100).toFixed(0)}%`
                : "guests scan freely. saving a row needs an account."}
            </p>
          </div>
        </div>
        <ControlPanel
          scanner={scanner}
          onRun={handleRun}
          onSave={handleSave}
          saving={saving}
          canSave={Boolean(scanner.record)}
          signedIn={Boolean(user)}
          compact
        />
      </div>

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

      {scanner.record ? (
        <div className="mt-4 no-print">
          <VerificationReceipt record={scanner.record} />
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-[0.8fr_1.2fr]">
        <QualityRadar values={scanner.stats ? [Math.min(100, scanner.stats.contrastEnhanced * 2), Math.min(100, (scanner.stats.enhanced?.stdDev ?? 0) * 1.5), Math.min(100, scanner.stats.raw.stdDev * 1.5), scanner.stats.enhanced ? Math.round((scanner.stats.enhanced.max - scanner.stats.enhanced.min) / 2.55) : 0, scanner.record ? Math.round(scanner.record.confidence * 100) : 0] : [0, 0, 0, 0, 0]} />
        <TenFingerEnrollment gray={scanner.enhanced} sourceLabel={scanner.sourceLabel} />
      </div>

      <OcclusionSurvivalCurve print={scanner.cropped} />
      <div className="mt-4"><OpticalInspection raw={scanner.cropped} enhanced={scanner.enhanced} /></div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/30 p-3">
        <div><p className="mono-label">{simple ? "Image views" : "Optical X-Ray"}</p><p className="mt-1 text-[11px] text-ink-muted">{simple ? "Inspect the real print and its ridge tiles." : "Inspect the real CLAHE output, structure tensor directions and local tile quality."}</p></div>
        <button type="button" aria-expanded={showXray} aria-controls="studio-xray" onClick={() => setShowXray((current) => !current)} className="min-h-11 shrink-0 rounded-full border border-line-strong px-3 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted hover:border-scan/50 hover:text-scan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan">{showXray ? simple ? "Hide views" : "Hide X-Ray" : simple ? "Show views" : "Open X-Ray View"}</button>
      </div>
      {showXray ? <div id="studio-xray"><OpticalXray raw={scanner.cropped} enhanced={scanner.enhanced} /></div> : null}

      {/* Everything an operator needs only once lives here. */}
      <details
        open={showAdvanced}
        onToggle={(event) => setShowAdvanced(event.currentTarget.open)}
        className="mt-4 rounded-xl border border-line bg-surface/30"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-[12.5px] text-ink-muted transition-colors hover:text-ink">
          <span>Preprocessing detail, engines and the tensor contract</span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
            {showAdvanced ? "hide" : "show"}
          </span>
        </summary>
        <div className="grid gap-3 border-t border-line p-3.5 lg:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="mono-label">raw against clahe</p>
              <button
                type="button"
                role="switch"
                aria-checked={scanner.claheEnabled}
                onClick={() => scanner.setClaheEnabled(!scanner.claheEnabled)}
                className={cn(
                  "relative h-5 w-9 rounded-full border transition-colors",
                  scanner.claheEnabled ? "border-scan/60 bg-scan/30" : "border-line bg-surface-hover",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3.5 w-3.5 rounded-full transition-transform",
                    scanner.claheEnabled ? "translate-x-[1.1rem] bg-scan" : "translate-x-0.5 bg-ink-faint",
                  )}
                />
              </button>
            </div>
            <ClaheCompare
              raw={scanner.cropped}
              enhanced={scanner.enhanced}
              enabled={scanner.claheEnabled}
            />
          </div>
          <div className="space-y-3">
            <EnginePanel scanner={scanner} />
            <div className="rounded-lg border border-line bg-canvas-deep/40 p-2.5">
              <p className="mono-label">tensor contract</p>
              <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-ink">
                [1, H, W, 3] float32 · grey replicated · divide 255
              </p>
              <p className="mt-1 font-mono text-[9px] leading-relaxed text-ink-faint">
                Normalisation and softmax are baked into the graph, so nothing is reapplied here.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Meter value={scanner.assets?.models.mobilenet_v2.available ? 100 : 0} tone="scan" />
              <Meter value={scanner.assets?.models.resnet50.available ? 100 : 0} tone="seal" />
            </div>
          </div>
        </div>
      </details>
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
