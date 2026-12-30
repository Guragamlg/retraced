"use client";

import * as React from "react";
import { Fingerprint, Lock, ScanLine, ShieldCheck, Trash2, TriangleAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, Spinner } from "@/components/ui/misc";
import { useCopy } from "@/components/theme/language-provider";
import { VAULT_COPY, ENROL_STAGE_ORDER } from "@/lib/vault/copy";
import { useVault } from "@/hooks/use-vault";
import { KeyPanel } from "@/components/vault/key-panel";
import { InspectDrawer } from "@/components/vault/inspect-drawer";
import { DamageCanvas, type DamageSnapshot, type DamageTool } from "@/components/vault/damage-canvas";
import { JudgeComparison } from "@/components/vault/judge-comparison";
import { VaultSource } from "@/components/vault/vault-source";
import { applyCLAHE, centreCropSquare, type GrayImage } from "@/lib/imaging";
import { cn } from "@/lib/utils";

/**
 * The vault workspace.
 *
 * Two columns on desktop: enrolment and the key on the left, the damage test on
 * the right. On a phone the same order stacks, because the flow is create, add,
 * then test. Nothing in this component receives a decrypted template: it works
 * with gray prints for display and with scores and names for results.
 */
export function VaultWorkspace() {
  const vault = useVault();
  const { simple } = useCopy();
  const copy = VAULT_COPY;
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);

  // Enrolment side.
  const [enrolPrint, setEnrolPrint] = React.useState<GrayImage | null>(null);
  const [enrolLabel, setEnrolLabel] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState<string | null>(null);

  // Testing side.
  const [probe, setProbe] = React.useState<GrayImage | null>(null);
  const [probeLabel, setProbeLabel] = React.useState<string | null>(null);
  const [probeEnhanced, setProbeEnhanced] = React.useState<GrayImage | null>(null);
  const [tool, setTool] = React.useState<DamageTool>("pen");
  const [brush, setBrush] = React.useState(11);
  const [damage, setDamage] = React.useState<DamageSnapshot | null>(null);
  const [inspectOpen, setInspectOpen] = React.useState(false);

  // The enhanced copy is the one the comparison shows on the right, so it is
  // computed once per print rather than on every damage change.
  React.useEffect(() => {
    if (!probe) {
      setProbeEnhanced(null);
      return;
    }
    setProbeEnhanced(applyCLAHE(probe, 2.4, 8).image);
  }, [probe]);

  const enrolledNames = vault.subjects.map((subject) => subject.row.display_name);
  const duplicate = enrolledNames.some(
    (existing) => existing.trim().toLowerCase() === name.trim().toLowerCase(),
  );

  const stageLabel = (() => {
    const stage = vault.stage as keyof typeof copy.enrol.stages | "idle";
    if (stage === "idle") return null;
    const entry = copy.enrol.stages[stage as keyof typeof copy.enrol.stages];
    return entry ? (simple ? entry.simple : entry.standard) : null;
  })();

  const result = vault.identification;
  const identifiedName = result?.match?.name ?? null;
  const matched = result && !result.rejected ? result.match : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      {/* Header ------------------------------------------------------- */}
      <header className="mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="scan">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            {simple ? copy.eyebrow.simple : copy.eyebrow.standard}
          </Badge>
          <Badge tone="good">
            <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
            AES-256-GCM
          </Badge>
          <Badge>
            {vault.subjects.length} {words(ui.saved)}
          </Badge>
        </div>
        <h1 className="mt-2.5 font-display text-[clamp(1.55rem,3.6vw,2.4rem)] leading-[1.12] tracking-[-0.01em] text-ink">
          {simple ? copy.title.simple[0] : copy.title.standard[0]}{" "}
          <span className="text-scan">{simple ? copy.title.simple[1] : copy.title.standard[1]}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
          {simple ? copy.lead.simple : copy.lead.standard}
        </p>
      </header>

      {!vault.supported ? (
        <Panel tone="warn">
          <p className="text-[12px] leading-relaxed text-warn">
            {simple ? copy.resolve.unsupported.simple : copy.resolve.unsupported.standard}
          </p>
        </Panel>
      ) : null}

      {vault.error ? (
        <Panel tone="warn" className="mb-4">
          <p className="flex items-start gap-2 text-[12px] leading-relaxed text-warn">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {vault.error}
          </p>
        </Panel>
      ) : null}

      {vault.notice ? (
        <Panel tone="good" className="mb-4">
          <div className="flex items-start gap-2">
            <p className="flex-1 text-[12px] leading-relaxed text-good">{vault.notice}</p>
            <button
              type="button"
              onClick={vault.clearNotice}
              className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint hover:text-ink"
            >
              {words(ui.dismiss)}
            </button>
          </div>
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Left column ------------------------------------------------ */}
        <div className="space-y-3">
          <KeyPanel vault={vault} />

          <section className="rounded-xl border border-line bg-surface/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="mono-label">{simple ? copy.enrol.title.simple : copy.enrol.title.standard}</p>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                {words(ui.sealedBeforeSave)}
              </span>
            </div>

            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[132px_minmax(0,1fr)]">
              <EnrolPreview gray={enrolPrint} />
              <VaultSource
                compact
                label={enrolLabel}
                onLoaded={(loaded) => {
                  setEnrolPrint(centreCropSquare(loaded.gray));
                  setEnrolLabel(loaded.name);
                  vault.setError(null);
                }}
              />
            </div>

            <label className="mt-2.5 block">
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                {simple ? copy.enrol.nameLabel.simple : copy.enrol.nameLabel.standard}
              </span>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={simple ? copy.enrol.namePlaceholder.simple : copy.enrol.namePlaceholder.standard}
                maxLength={40}
                className="mt-1"
                name="subject-name"
              />
            </label>

            {duplicate ? (
              <p className="mt-1 font-mono text-[10px] text-warn">
                {words(ui.duplicateName)}
              </p>
            ) : null}

            <Button
              type="button"
              variant="scan"
              size="sm"
              className="mt-2.5 w-full"
              disabled={vault.busy || !enrolPrint || !name.trim() || duplicate || vault.status !== "ready"}
              onClick={async () => {
                if (!enrolPrint) return;
                const saved = await vault.enrol(name.trim(), enrolPrint);
                if (saved) {
                  setName("");
                  setEnrolPrint(null);
                  setEnrolLabel(null);
                }
              }}
            >
              {vault.busy ? <Spinner /> : <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />}
              {simple ? copy.enrol.submit.simple : copy.enrol.submit.standard}
            </Button>

            {vault.status === "locked" ? (
              <p className="mt-2 font-mono text-[10px] leading-relaxed text-warn">
                {simple ? copy.resolve.signedOut.simple : copy.resolve.signedOut.standard}
              </p>
            ) : null}

            {stageLabel ? (
              <div className="mt-2">
                <div className="flex items-center gap-1">
                  {ENROL_STAGE_ORDER.map((stage, index) => {
                    const active = ENROL_STAGE_ORDER.indexOf(
                      vault.stage as (typeof ENROL_STAGE_ORDER)[number],
                    );
                    return (
                      <span
                        key={stage}
                        className={cn(
                          "h-0.5 flex-1 rounded-full transition-colors",
                          index <= active ? "bg-scan" : "bg-line",
                        )}
                      />
                    );
                  })}
                </div>
                <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-scan" aria-live="polite">
                  {stageLabel}
                </p>
              </div>
            ) : null}
          </section>

          {/* Enrolled list ------------------------------------------- */}
          <section className="rounded-xl border border-line bg-surface/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="mono-label flex items-center gap-1.5">
                <Users className="h-3 w-3" aria-hidden="true" />
                {words(ui.inVault)}
              </p>
              {vault.loading ? <Spinner /> : null}
            </div>

            {vault.unreadable > 0 ? (
              <p className="mt-2 rounded-lg border border-warn/40 bg-warn/10 p-2 font-mono text-[10px] leading-relaxed text-warn">
                {vault.unreadable} {vault.unreadable === 1 ? words(ui.unreadableOne) : words(ui.unreadable)}
              </p>
            ) : null}

            {vault.subjects.length === 0 ? (
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-faint">
                {simple ? copy.enrol.empty.simple : copy.enrol.empty.standard}
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {vault.subjects.map((subject) => {
                  const row = subject.row;
                  return (
                    <li
                      key={row.id}
                      className="flex items-center gap-2 rounded-lg border border-line bg-canvas-deep/30 px-2 py-1.5"
                    >
                      <Thumb dataUrl={subject.template.thumbnail} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] text-ink">{row.display_name}</p>
                        <p className="truncate font-mono text-[8.5px] uppercase tracking-[0.06em] text-ink-faint">
                          {`${row.ciphertext.length} chars · iv ${row.iv.slice(0, 6)}`}
                        </p>
                      </div>
                      {confirmDelete === row.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await vault.remove(row.id);
                              setConfirmDelete(null);
                            }}
                            className="rounded-full bg-crit/15 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.06em] text-crit hover:bg-crit/25"
                          >
                            {words(ui.delete)}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="rounded-full px-2 py-1 font-mono text-[9px] uppercase tracking-[0.06em] text-ink-faint hover:text-ink"
                          >
                            {words(ui.keep)}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(row.id)}
                          aria-label={`Delete ${row.display_name}`}
                          className="rounded-full p-1.5 text-ink-faint transition-colors hover:bg-crit/10 hover:text-crit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crit"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <InspectDrawer rows={vault.rows} open={inspectOpen} onToggle={setInspectOpen} />
        </div>

        {/* Right column ----------------------------------------------- */}
        <div className="space-y-3">
          <section className="rounded-xl border border-line bg-surface/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="mono-label flex items-center gap-1.5">
                <ScanLine className="h-3 w-3 text-scan" aria-hidden="true" />
                {simple ? copy.identify.title.simple : copy.identify.title.standard}
              </p>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                {vault.subjects.length} {words(ui.toCompare)}
              </span>
            </div>

            <div className="mt-2.5">
              <VaultSource
                label={probeLabel}
                onLoaded={(loaded) => {
                  // Squared at the source, not later. The damage layer is a
                  // square canvas, so a non square print would be cropped by
                  // the pipeline after the marks were already placed, and every
                  // mark would land a little off the ridge it was drawn on.
                  setProbe(centreCropSquare(loaded.gray));
                  setProbeLabel(loaded.name);
                  setDamage(null);
                  vault.setError(null);
                }}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface/50 p-0.5">
              {(
                [
                  ["pen", copy.identify.toolPen],
                  ["smudge", copy.identify.toolSmudge],
                  ["hide", copy.identify.toolHide],
                  ["erase", copy.identify.toolErase],
                ] as const
              ).map(([id, text]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  aria-pressed={tool === id}
                  className={cn(
                    "rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan",
                    tool === id ? "bg-scan/15 text-scan" : "text-ink-faint hover:text-ink",
                  )}
                >
                  {simple ? text.simple : text.standard}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-1.5 pr-2">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-faint">
                  {simple ? copy.identify.brush.simple : copy.identify.brush.standard}
                </span>
                <input
                  type="range"
                  min={4}
                  max={26}
                  value={brush}
                  onChange={(event) => setBrush(Number(event.target.value))}
                  className="h-1 w-16 accent-[var(--scan)]"
                  aria-label="Brush size"
                />
              </label>
            </div>

            <div className="mt-2.5">
              <DamageCanvas gray={probe} tool={tool} brush={brush} onChange={setDamage} />
            </div>

            <Button
              type="button"
              variant="scan"
              size="sm"
              className="mt-2.5 w-full"
              disabled={vault.busy || !probe || vault.status !== "ready" || vault.subjects.length === 0}
              onClick={async () => {
                if (!probe) return;
                await vault.identify(probe, damage?.mask ?? null);
              }}
            >
              {vault.busy ? <Spinner /> : <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />}
              {vault.busy
                ? simple
                  ? copy.identify.running.simple
                  : copy.identify.running.standard
                : simple
                  ? copy.identify.run.simple
                  : copy.identify.run.standard}
            </Button>

            {vault.subjects.length === 0 ? (
              <p className="mt-2 font-mono text-[10px] leading-relaxed text-warn">
                {simple ? copy.identify.reasonEmpty.simple : copy.identify.reasonEmpty.standard}
              </p>
            ) : null}
          </section>

          {/* Verdict ------------------------------------------------- */}
          {result ? (
            <section
              className={cn(
                "rounded-xl border p-3",
                matched ? "border-good/35 bg-good/[0.05]" : "border-warn/35 bg-warn/[0.05]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="mono-label text-ink-faint">
                    {matched
                      ? simple
                        ? copy.identify.identified.simple
                        : copy.identify.identified.standard
                      : simple
                        ? copy.identify.rejected.simple
                        : copy.identify.rejected.standard}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 truncate font-display text-[clamp(1.2rem,3vw,1.6rem)] leading-tight",
                      matched ? "text-ink" : "text-warn",
                    )}
                  >
                    {matched?.name ?? (simple ? "Nobody in the cabinet" : "No subject cleared the bar")}
                  </p>
                </div>
                <Badge tone={matched ? "good" : "warn"}>
                  {(matched?.score ?? result.ranked[0]?.score ?? 0).toFixed(3)}
                </Badge>
              </div>

              <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-muted">
                {result.reason === "below-threshold"
                  ? simple
                    ? copy.identify.reasonBelow.simple
                    : copy.identify.reasonBelow.standard
                  : result.reason === "no-evidence"
                    ? simple
                      ? copy.identify.reasonNoEvidence.simple
                      : copy.identify.reasonNoEvidence.standard
                    : result.reason === "empty-vault"
                      ? simple
                        ? copy.identify.reasonEmpty.simple
                        : copy.identify.reasonEmpty.standard
                      : `${result.obscuredTiles} of ${result.totalTiles} ridge tiles were treated as damaged, and the rest carried the match at ${(matched ? matched.coverage * 100 : 0).toFixed(0)}% coverage.`}
              </p>

              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                {simple ? copy.identify.rank.simple : copy.identify.rank.standard}
              </p>
              <ul className="mt-1 space-y-1">
                {result.ranked.slice(0, 5).map((entry, index) => (
                  <li key={entry.id}>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className={cn("truncate", index === 0 && matched ? "text-good" : "text-ink-muted")}>
                        {entry.name}
                      </span>
                      <span className="tabular text-ink-faint">{entry.score.toFixed(3)}</span>
                    </div>
                    <div className="mt-0.5 h-0.5 overflow-hidden rounded-full bg-line">
                      <div
                        className={cn("h-full rounded-full", index === 0 && matched ? "bg-good" : "bg-ink-faint/50")}
                        style={{ width: `${Math.max(2, Math.min(100, entry.score * 100))}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <JudgeComparison
            raw={probe}
            enhanced={probeEnhanced}
            mask={damage?.mask ?? null}
            result={result}
            name={identifiedName}
          />
        </div>
      </div>
    </div>
  );
}

function Panel({
  children,
  tone,
  className,
}: {
  children: React.ReactNode;
  tone: "warn" | "good";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-3 rounded-xl border p-2.5",
        tone === "warn" ? "border-warn/40 bg-warn/10" : "border-good/40 bg-good/10",
        className,
      )}
    >
      {children}
    </div>
  );
}

function EnrolPreview({ gray }: { gray: GrayImage | null }) {
  const { simple } = useCopy();
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  const edge = 132;

  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, edge, edge);
    if (!gray) return;
    const staging = document.createElement("canvas");
    staging.width = gray.width;
    staging.height = gray.height;
    const stagingContext = staging.getContext("2d");
    if (!stagingContext) return;
    const image = stagingContext.createImageData(gray.width, gray.height);
    for (let i = 0, p = 0; i < gray.data.length; i += 1, p += 4) {
      const value = gray.data[i];
      image.data[p] = value;
      image.data[p + 1] = value;
      image.data[p + 2] = value;
      image.data[p + 3] = 255;
    }
    stagingContext.putImageData(image, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(staging, 0, 0, edge, edge);
  }, [gray]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-canvas-deep/70">
      <canvas
        ref={ref}
        width={edge}
        height={edge}
        className="block aspect-square w-full"
        role="img"
        aria-label={gray ? words({ standard: "Print ready to enrol", simple: "Picture ready to save" }) : words(ui.noPrintYet)}
      />
      {!gray ? (
        <div className="absolute inset-0 grid place-items-center px-2 text-center">
          <span className="font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.1em] text-ink-faint">
            {words(ui.noPrintYet)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function Thumb({ dataUrl }: { dataUrl: string | null }) {
  if (!dataUrl) {
    return <span className="h-7 w-7 shrink-0 rounded border border-line bg-canvas-deep/60" />;
  }
  return (
    // The thumbnail is sealed inside the ciphertext like everything else, so it
    // is only ever a blob URL made from decrypted bytes at render time.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt=""
      className="h-7 w-7 shrink-0 rounded border border-line object-cover"
      loading="lazy"
    />
  );
}
