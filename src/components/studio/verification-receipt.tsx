"use client";

import * as React from "react";
import { Download, Printer, ShieldCheck } from "lucide-react";
import { GmsMark, ProvenanceSeal } from "@/components/brand/gms-mark";
import { Badge, Meter } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { MODELS } from "@/lib/models";
import { formatDate, formatMs } from "@/lib/utils";
import type { ScanRecord } from "@/hooks/use-scanner";

const MODE_LABEL: Record<ScanRecord["mode"], string> = {
  mobilenet_v2: "Edge Fast",
  resnet50: "Forensic Deep",
  consensus: "Dual model consensus",
};

/**
 * Printable forensic receipt. The school crest sits as an etched watermark
 * behind the body, never over the numbers.
 */
export function VerificationReceipt({ record }: { record: ScanRecord }) {
  const receiptRef = React.useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = React.useState(false);

  const verdictVerified = record.status === "verified";

  function handlePrint() {
    window.print();
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      const { default: jsPDF } = await import("jspdf").catch(() => ({ default: null }));
      if (!jsPDF) {
        // Fallback: download a JSON record so the receipt is still portable.
        const blob = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `retraced-receipt-${record.hash.slice(0, 12)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }
      const doc = new jsPDF({ unit: "pt", format: "a5" });
      drawPdfReceipt(doc, record);
      doc.save(`retraced-receipt-${record.hash.slice(0, 12)}.pdf`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 no-print">
        <Button type="button" size="sm" variant="subtle" onClick={handlePrint}>
          <Printer className="h-3.5 w-3.5" />
          Print receipt
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={handleDownload} disabled={downloading}>
          <Download className="h-3.5 w-3.5" />
          {downloading ? "Preparing" : "Download"}
        </Button>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
          {record.runs.length} engine{record.runs.length > 1 ? "s" : ""} · {record.claheEnabled ? "clahe on" : "clahe off"}
        </span>
      </div>

      <div
        ref={receiptRef}
        className="print-sheet relative overflow-hidden rounded-xl border border-line bg-surface p-5"
      >
        {/* Etched institutional watermark */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.045]" aria-hidden="true">
          <div className="h-[78%] w-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/gms-logo.png"
              alt=""
              className="h-full w-auto select-none"
              style={{ filter: "grayscale(1)" }}
            />
          </div>
        </div>

        <div className="relative">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
            <div className="flex items-center gap-2.5">
              <GmsMark size={34} />
              <div>
                <p className="font-display text-[13.5px] font-semibold text-ink">
                  Verification Dossier
                </p>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
                  Edge Biometrics Lab · GEMS Millennium School, Sharjah
                </p>
              </div>
            </div>
            <Badge tone={verdictVerified ? "good" : "warn"}>
              <ShieldCheck className="h-3 w-3" />
              {verdictVerified ? "verified" : "below threshold"}
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Field label="subject" value={record.predictedSubject} emphasis />
            <Field label="confidence" value={`${(record.confidence * 100).toFixed(2)}%`} />
            <Field label="threshold" value={`${(record.threshold * 100).toFixed(0)}%`} />
            <Field label="mode" value={MODE_LABEL[record.mode]} />
            <Field label="captured" value={formatDate(record.createdAt)} />
            <Field label="source" value={record.sourceLabel} />
          </div>

          <div className="mt-4 space-y-2">
            <p className="mono-label">engine readings</p>
            {record.runs.map((run) => (
              <div key={run.model} className="rounded-lg border border-line bg-canvas-deep/40 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] text-ink">
                    {MODELS[run.model].name},{" "}
                    <span className="text-ink-muted">{MODELS[run.model].quantization}</span>
                  </span>
                  <span className="font-mono text-[10.5px] tabular text-ink-faint">
                    {formatMs(run.inferenceMs)} · {MODELS[run.model].sizeLabel}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="w-24 truncate font-mono text-[10.5px] text-ink">
                    {run.predictions[0]?.subject ?? "n/a"}
                  </span>
                  <Meter value={(run.predictions[0]?.confidence ?? 0) * 100} tone="scan" />
                  <span className="w-14 text-right font-mono text-[10.5px] tabular text-ink-muted">
                    {((run.predictions[0]?.confidence ?? 0) * 100).toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-line px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                tensor
              </p>
              <p className="font-mono text-[11px] tabular text-ink">
                1 x {record.inputSize} x {record.inputSize} x 3 float32, NHWC
              </p>
            </div>
            <div className="rounded-lg border border-line px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                consensus
              </p>
              <p className="font-mono text-[11px] tabular text-ink">
                {record.consensus.agreement ? "consensus match" : "review required"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                verification hash, sha-256
              </p>
              <p className="mt-0.5 break-all font-mono text-[10px] leading-relaxed text-ink-muted">
                {record.hash}
              </p>
              <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-ink-faint">
                Raw biometric data was not transmitted. Inference ran locally with ONNX Runtime
                WebAssembly. This dossier attests to a decision, not an image.
              </p>
            </div>
            <ProvenanceSeal size={70} className="shrink-0 self-end" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div>
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">{label}</p>
      <p
        className={
          emphasis
            ? "font-display text-[14px] font-medium text-ink"
            : "font-mono text-[11.5px] tabular text-ink"
        }
      >
        {value}
      </p>
    </div>
  );
}

function drawPdfReceipt(doc: import("jspdf").jsPDF, record: ScanRecord) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 34;
  let cursor = 52;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Verification Dossier", margin, cursor);
  cursor += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text("Edge Biometrics Lab, GEMS Millennium School, Sharjah", margin, cursor);
  cursor += 8;
  doc.text("Verified via Edge Biometrics Lab. Established 2010.", margin, cursor);
  cursor += 6;
  doc.setDrawColor(190);
  doc.line(margin, cursor, pageWidth - margin, cursor);
  cursor += 18;

  doc.setTextColor(20);
  const rows: Array<[string, string]> = [
    ["Subject", record.predictedSubject],
    ["Confidence", `${(record.confidence * 100).toFixed(2)}%`],
    ["Threshold", `${(record.threshold * 100).toFixed(0)}%`],
    ["Mode", MODE_LABEL[record.mode]],
    ["Captured", formatDate(record.createdAt)],
    ["Source", record.sourceLabel],
    ["CLAHE", record.claheEnabled ? "enabled, 8x8, clip 2.0" : "disabled"],
    ["Tensor", `1 x ${record.inputSize} x ${record.inputSize} x 3 float32`],
    ["Consensus", record.consensus.agreement ? "match" : "review required"],
    ["Verdict", record.status.toUpperCase()],
  ];

  doc.setFontSize(9);
  for (const [label, value] of rows) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(120);
    doc.text(label.toUpperCase(), margin, cursor);
    doc.setFont("courier", "normal");
    doc.setTextColor(20);
    doc.text(value, margin + 96, cursor);
    cursor += 14;
  }

  cursor += 6;
  doc.setDrawColor(190);
  doc.line(margin, cursor, pageWidth - margin, cursor);
  cursor += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text("VERIFICATION HASH, SHA-256", margin, cursor);
  cursor += 10;
  doc.setFont("courier", "normal");
  doc.setTextColor(30);
  const lines = doc.splitTextToSize(record.hash, pageWidth - margin * 2);
  doc.text(lines, margin, cursor);
  cursor += lines.length * 9 + 12;

  doc.setTextColor(110);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  const note = doc.splitTextToSize(
    "Raw biometric data was not transmitted. Inference ran locally with ONNX Runtime WebAssembly. This dossier attests to a decision, not an image.",
    pageWidth - margin * 2,
  );
  doc.text(note, margin, cursor);
}
