"use client";

import * as React from "react";
import { ImagePlus, Plug, Radio, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Spinner } from "@/components/ui/misc";
import { SAMPLE_PRINTS } from "@/hooks/use-scanner";
import { loadImageFile, loadImageFromUrl, isAcceptedImage, type LoadedImage } from "@/lib/imaging";
import { parseHidReport, requestReader, webHidSupported, type HidDeviceLike } from "@/lib/scanner-device";
import { frameToDataUrl, bridgePayloadToFile, readBridge } from "@/lib/scanner-device";
import { useCopy } from "@/components/theme/language-provider";
import { VAULT_COPY } from "@/lib/vault/copy";
import { cn } from "@/lib/utils";

/**
 * Where a print comes from, for the vault flow.
 *
 * Same three sources the studio offers, and the same reader library, so a
 * plugged-in USB reader behaves identically in both places. The difference is
 * only where the frame goes: here it lands in the vault's own state instead of
 * the scanner record.
 */
export function VaultSource({
  onLoaded,
  label,
  compact,
}: {
  onLoaded: (loaded: LoadedImage) => void;
  label: string | null;
  compact?: boolean;
}) {
  const { simple } = useCopy();
  const copy = VAULT_COPY.enrol;
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const deviceRef = React.useRef<HidDeviceLike | null>(null);
  const [connected, setConnected] = React.useState<string | null>(null);
  const [pairing, setPairing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hidReady, setHidReady] = React.useState<boolean | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [mode, setMode] = React.useState<"reader" | "bridge" | "file" | "sample">("file");
  const [bridge, setBridge] = React.useState("http://127.0.0.1:8765/latest-scan");

  React.useEffect(() => {
    setHidReady(webHidSupported());
    const stored = window.localStorage.getItem("retraced:bridge");
    if (stored) setBridge(stored);
  }, []);

  const handleReport = React.useCallback(
    (event: { data: DataView }) => {
      const frame = parseHidReport(event.data);
      if (!frame) return;
      const url = frameToDataUrl(frame.pixels, frame.width, frame.height);
      if (!url) return;
      void (async () => {
        try {
          const blob = await (await fetch(url)).blob();
          onLoaded(await loadImageFile(blob, "reader-frame.png"));
        } catch {
          setError("That reader frame could not be read.");
        }
      })();
    },
    [onLoaded],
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
      // A reader unplugged mid-session throws here, which is expected.
    }
  }, []);

  React.useEffect(() => {
    return () => {
      void detach();
    };
  }, [detach]);

  async function pair() {
    setError(null);
    setPairing(true);
    try {
      const device = await requestReader();
      if (!device) return;
      await device.open();
      device.oninputreport = handleReport;
      deviceRef.current = device;
      setConnected(device.productName?.trim() || "USB reader");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The browser could not open that reader. Close any vendor app that is holding it.",
      );
    } finally {
      setPairing(false);
    }
  }

  const fromFile = React.useCallback(async (file: File) => {
    if (!isAcceptedImage(file)) {
      setError(simple ? ui.notAnImage.simple : ui.notAnImage.standard);
      return;
    }
    setError(null);
    try {
      onLoaded(await loadImageFile(file, file.name));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That image could not be read.");
    }
  }, [onLoaded, simple, ui.notAnImage.simple, ui.notAnImage.standard]);

  React.useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input,textarea,[contenteditable='true']")) return;
      const item = Array.from(event.clipboardData?.items ?? []).find((entry) => entry.kind === "file" && entry.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (file) { event.preventDefault(); void fromFile(file); }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [fromFile]);

  async function fromBridge() {
    setError(null);
    try {
      const frame = await readBridge(bridge.trim());
      const payload = frame.image ?? frame.base64 ?? frame.data ?? frame.template;
      if (!payload) throw new Error("The local reader bridge returned no image.");
      const file = bridgePayloadToFile(payload, "local-reader-scan.jpg");
      onLoaded(await loadImageFile(file, file.name));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The local bridge could not be read.");
    }
  }

  const tab = (id: "reader" | "bridge" | "file" | "sample", text: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setMode(id)}
      aria-pressed={mode === id}
      className={cn(
        "rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan",
        mode === id ? "bg-scan/15 text-scan" : "text-ink-faint hover:text-ink",
      )}
    >
      {text}
    </button>
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1 rounded-full border border-line bg-surface/50 p-0.5">
        {tab("reader", simple ? copy.sourceReader.simple : copy.sourceReader.standard)}
        {tab("bridge", simple ? "Local link" : "Local bridge")}
        {tab("file", simple ? copy.sourceFile.simple : copy.sourceFile.standard)}
        {tab("sample", simple ? copy.sourceSample.simple : copy.sourceSample.standard)}
        <span className="ml-auto mr-2 max-w-[45%] truncate font-mono text-[9px] text-ink-faint">
          {label ?? words(ui.noCapture)}
        </span>
      </div>

      {mode === "reader" ? (
        <div className="rounded-lg border border-line bg-canvas-deep/30 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label flex items-center gap-1.5">
              <Plug className="h-3 w-3" aria-hidden="true" /> {words(ui.reader)}
            </p>
            {connected ? (
              <Badge tone="good">
                <Radio className="h-2.5 w-2.5" aria-hidden="true" /> {words(ui.readerLive)}
              </Badge>
            ) : (
              <Badge>{words(ui.readerIdle)}</Badge>
            )}
          </div>
          {connected ? (
            <p className="mt-2 text-[11.5px] text-ink-muted">
              {connected}. {words(ui.readerPaired)}
            </p>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={pairing || hidReady === false}
              onClick={pair}
            >
              {pairing ? <Spinner /> : <Plug className="h-3.5 w-3.5" aria-hidden="true" />}
              {hidReady === false ? words(ui.readerUnavailable) : words(ui.connectReader)}
            </Button>
          )}
          {connected ? (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => void detach()}>
              {words(ui.disconnect)}
            </Button>
          ) : null}
        </div>
      ) : null}

      {mode === "bridge" ? (
        <div className="rounded-lg border border-line bg-canvas-deep/30 p-2.5">
          <label className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">Loopback reader endpoint</label>
          <div className="mt-1 flex gap-1.5">
            <input value={bridge} onChange={(event) => setBridge(event.target.value)} spellCheck={false} aria-label="Local scanner bridge endpoint" className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-[10px] text-ink" />
            <Button type="button" size="sm" variant="subtle" onClick={() => { window.localStorage.setItem("retraced:bridge", bridge.trim()); void fromBridge(); }}>Read</Button>
          </div>
          <p className="mt-1 font-mono text-[9px] text-ink-faint">Default: 127.0.0.1:8765</p>
        </div>
      ) : null}

      {mode === "file" ? (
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
            if (file) void fromFile(file);
          }}
          className={cn(
            "rounded-lg border border-dashed px-3 py-4 text-center transition-colors",
            dragging ? "border-scan/60 bg-scan/[0.06]" : "border-line bg-canvas-deep/30",
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void fromFile(file);
            }}
          />
          <ImagePlus className="mx-auto h-4 w-4 text-ink-faint" aria-hidden="true" />
          <p className="mt-1 text-[11.5px] text-ink-muted">{words(ui.dropPrint)}</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            png · jpg · webp · bmp
          </p>
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => inputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" /> {words(ui.browse)}
          </Button>
        </div>
      ) : null}

      {mode === "sample" ? (
        <div className={cn("grid gap-1.5", compact ? "grid-cols-3" : "grid-cols-2")}>
          {SAMPLE_PRINTS.slice(0, compact ? 3 : 6).map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  onLoaded(await loadImageFromUrl(sample.url, sample.label));
                } catch {
                  setError("That sample could not be loaded.");
                }
              }}
              className="rounded-lg border border-line bg-canvas-deep/30 px-2 py-1.5 text-left transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
            >
              <span className="block truncate text-[11px] text-ink">{sample.label}</span>
              <span className="block truncate font-mono text-[8.5px] uppercase tracking-[0.06em] text-ink-faint">
                {sample.note}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-warn/40 bg-warn/10 p-2 font-mono text-[10px] leading-relaxed text-warn">
          {error}
        </p>
      ) : null}
    </div>
  );
}
