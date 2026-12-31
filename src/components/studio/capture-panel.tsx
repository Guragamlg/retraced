"use client";

import * as React from "react";
import { Cable, Fingerprint, HardDriveDownload, ImagePlus, Plug, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Spinner } from "@/components/ui/misc";
import { InstrumentLed } from "@/components/ui/instrument-led";
import { cn } from "@/lib/utils";
import { useCopy } from "@/components/theme/language-provider";
import type { useScanner } from "@/hooks/use-scanner";
import {
  KNOWN_READERS,
  parseHidReport,
  readBridge,
  requestReader,
  webHidSupported,
  type HidDeviceLike,
} from "@/lib/scanner-device";

type Scanner = ReturnType<typeof useScanner>;

const BRIDGE_KEY = "retraced:bridge";

/**
 * Capture panel.
 *
 * A plugged-in reader is the primary source. WebHID covers readers that expose
 * a capture report directly, a local bridge covers the ones that ship a vendor
 * daemon, and files and bundled samples stay for testing without hardware.
 */
export function CapturePanel({ scanner }: { scanner: Scanner }) {
  const { simple } = useCopy();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const deviceRef = React.useRef<HidDeviceLike | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [pairing, setPairing] = React.useState(false);
  const [connected, setConnected] = React.useState<string | null>(null);
  const [deviceError, setDeviceError] = React.useState<string | null>(null);
  const [bridge, setBridge] = React.useState("");
  const [bridgeSaved, setBridgeSaved] = React.useState(false);
  // Feature detection cannot run during the server render, so the first paint
  // stays neutral and the capability lands after mount. Without this the page
  // would hydrate a different sentence than it rendered.
  const [hidReady, setHidReady] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    setHidReady(webHidSupported());
    const stored = window.localStorage.getItem(BRIDGE_KEY);
    setBridge(stored || "http://127.0.0.1:8765/latest-scan");
    if (stored) setBridgeSaved(true);
  }, []);

  // Clipboard paste is a local input path. Only image files from a user paste
  // are accepted, and editable text fields retain their ordinary paste behavior.
  React.useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']")) return;
      const items = Array.from(event.clipboardData?.items ?? []);
      const image = items.find((item) => item.kind === "file" && item.type.startsWith("image/"));
      const file = image?.getAsFile();
      if (!file) return;
      event.preventDefault();
      void scanner.loadSource(file);
    }
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [scanner.loadSource]);

  const handleReport = React.useCallback(
    (event: { data: DataView }) => {
      const frame = parseHidReport(event.data);
      if (!frame) return;
      scanner.ingestReaderFrame(frame, connected ?? "reader");
    },
    [scanner, connected],
  );

  const detach = React.useCallback(async () => {
    const device = deviceRef.current;
    deviceRef.current = null;
    setConnected(null);
    if (!device) return;
    device.oninputreport = null;
    try {
      if (device.opened) await device.close();
    } catch {
      // A reader that was unplugged mid-session throws here, which is fine.
    }
  }, []);

  React.useEffect(() => {
    return () => {
      void detach();
    };
  }, [detach]);

  async function pair() {
    setDeviceError(null);
    setPairing(true);
    try {
      const device = await requestReader();
      if (!device) return;
      await device.open();
      device.oninputreport = handleReport;
      deviceRef.current = device;
      setConnected(device.productName?.trim() || "USB reader");
    } catch (caught) {
      setDeviceError(
        caught instanceof Error
          ? caught.message
          : "The browser could not open that reader. Close any vendor app that is holding it.",
      );
    } finally {
      setPairing(false);
    }
  }

  async function pullFromBridge() {
    setDeviceError(null);
    const endpoint = bridge.trim();
    if (!endpoint) return;
    try {
      const frame = await readBridge(endpoint);
      const payload = frame.image ?? frame.base64 ?? frame.data;
      if (!payload) throw new Error("The bridge answered without an image.");
      await scanner.ingestBridgePayload(payload, "Reader bridge");
      setConnected("Local bridge");
    } catch (caught) {
      setDeviceError(
        caught instanceof Error
          ? caught.message
          : "The bridge did not answer. Check the endpoint and that the daemon is running.",
      );
    }
  }

  return (
    <div className="space-y-3">
      {/* Reader -------------------------------------------------------- */}
      <div className="rounded-xl border border-line bg-canvas-deep/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="mono-label flex items-center gap-1.5">
            <Plug className="h-3 w-3" />
            plug-in reader
          </p>
          {connected ? (
            <Badge tone="good">
              <InstrumentLed state="verified" />
              live
            </Badge>
          ) : (
            <Badge><InstrumentLed state="standby" />idle</Badge>
          )}
        </div>

        {connected ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-good/30 bg-good/[0.06] px-2.5 py-2">
            <div className="min-w-0">
              <p className="truncate text-[12.5px] text-ink">{connected}</p>
              <p className="font-mono text-[9.5px] text-ink-faint">
                waiting for a finger. every frame stays in this tab.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void detach()}
              className="rounded p-1 text-ink-faint transition-colors hover:text-ink"
              aria-label="Disconnect the reader"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <Button
              type="button"
              size="sm"
              variant="scan"
              className="w-full"
              onClick={() => void pair()}
              disabled={pairing || hidReady === false}
            >
              {pairing ? <Spinner /> : <Fingerprint className="h-3.5 w-3.5" />}
              {pairing ? "Opening the reader" : "Connect reader"}
            </Button>
            <p className="font-mono text-[9.5px] leading-relaxed text-ink-faint">
              {hidReady === false
                ? "This browser does not expose WebHID. Use Chrome or Edge, or the local bridge underneath."
                : "Chrome or Edge on the lab machine. Pair once per session; the reader streams a frame every time a finger lands."}
            </p>
          </div>
        )}

        <details className="group mt-2.5">
          <summary className="flex cursor-pointer list-none items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint transition-colors hover:text-ink">
            <Cable className="h-3 w-3" />
            local bridge
            <span className="ml-auto text-ink-faint/70">optional</span>
          </summary>
          <div className="mt-2 space-y-1.5">
            <p className="text-[11.5px] leading-relaxed text-ink-muted">
              For readers that ship a vendor daemon, point this at the endpoint it serves. The page
              reads one frame per press.
            </p>
            <div className="flex gap-1.5">
              <input
                value={bridge}
                onChange={(event) => {
                  setBridge(event.target.value);
                  setBridgeSaved(false);
                }}
                placeholder="http://127.0.0.1:8765/latest-scan"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-[11px] text-ink placeholder:text-ink-faint/70 focus:border-scan/60 focus:outline-none"
              />
              <Button
                type="button"
                size="sm"
                variant="subtle"
                onClick={() => {
                  window.localStorage.setItem(BRIDGE_KEY, bridge.trim());
                  setBridgeSaved(true);
                  void pullFromBridge();
                }}
                disabled={!bridge.trim()}
              >
                <HardDriveDownload className="h-3.5 w-3.5" />
                Read
              </Button>
            </div>
            {bridgeSaved ? (
              <p className="font-mono text-[9px] text-good">endpoint saved on this device</p>
            ) : null}
          </div>
        </details>

        <p className="mt-2 flex items-center gap-1 font-mono text-[9px] text-ink-faint">
          <ShieldCheck className="h-3 w-3 text-scan" />
          readers used: {KNOWN_READERS.slice(0, 3).map((reader) => reader.name).join(", ")} and similar
        </p>

        {deviceError ? (
          <p className="mt-2 rounded-md border border-warn/40 bg-warn/10 p-2 font-mono text-[10px] leading-relaxed text-warn">
            {deviceError}
          </p>
        ) : null}
      </div>

      {/* File ---------------------------------------------------------- */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void scanner.loadSource(file);
        }}
        className={cn(
          "flex items-center gap-2.5 rounded-xl border border-dashed px-3 py-2.5 transition-colors",
          dragging ? "border-scan bg-scan/5" : "border-line-strong/60 hover:border-scan/50",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/bmp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void scanner.loadSource(file);
            event.currentTarget.value = "";
          }}
        />
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-muted">
          <Upload className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] text-ink">Drop a print, or browse</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            {simple ? "Paste image or choose a file" : "PNG · JPG · WEBP · BMP · Ctrl+V / Cmd+V"}
          </p>
        </div>
        <Button type="button" size="sm" variant="subtle" onClick={() => inputRef.current?.click()}>
          <ImagePlus className="h-3.5 w-3.5" />
          File
        </Button>
      </div>

      {/* Samples ------------------------------------------------------- */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="mono-label">test prints</p>
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            no reader needed
          </span>
        </div>
        <div className="grid gap-1.5">
          {scanner.samplePrints.slice(0, 3).map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => void scanner.loadSample(sample)}
              className={cn(
                "row-tactile flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left",
                scanner.sourceLabel === sample.label
                  ? "border-scan/60 bg-scan/[0.07]"
                  : "border-line bg-canvas-deep/40 hover:border-line-strong",
              )}
              title={sample.note}
            >
              <span className="truncate text-[11.5px] text-ink-muted">{sample.note}</span>
              <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-faint">
                {sample.id.replace("sample-", "p")}
              </span>
            </button>
          ))}
        </div>
      </div>

      {scanner.source ? (
        <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-2.5 py-2">
          <div className="min-w-0">
            <p className="truncate text-[12px] text-ink">{scanner.sourceLabel}</p>
            <p className="font-mono text-[9px] text-ink-faint">
              {scanner.source.width} x {scanner.source.height} px
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Badge tone="scan">local</Badge>
            <button
              type="button"
              onClick={scanner.clearSource}
              className="rounded p-1 text-ink-faint transition-colors hover:text-ink"
              aria-label="Clear the capture"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
