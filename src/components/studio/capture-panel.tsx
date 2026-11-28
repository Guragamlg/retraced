"use client";

import * as React from "react";
import Image from "next/image";
import { Camera, ImagePlus, RotateCcw, Upload, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Spinner } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { useScanner } from "@/hooks/use-scanner";

type Scanner = ReturnType<typeof useScanner>;

export function CapturePanel({ scanner }: { scanner: Scanner }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [cameraState, setCameraState] = React.useState<"idle" | "starting" | "live" | "error">(
    "idle",
  );
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const stopCamera = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraState("idle");
  }, []);

  React.useEffect(() => stopCamera, [stopCamera]);

  async function startCamera() {
    setCameraError(null);
    setCameraState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("live");
    } catch (caught) {
      setCameraState("error");
      setCameraError(
        caught instanceof Error
          ? `Camera unavailable: ${caught.message}`
          : "Camera permission was refused.",
      );
    }
  }

  async function shoot() {
    if (!videoRef.current) return;
    await scanner.captureFromVideo(videoRef.current);
    stopCamera();
  }

  return (
    <div className="space-y-3">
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
          "relative flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
          dragging
            ? "border-scan bg-scan/5"
            : "border-line-strong/70 bg-canvas-deep/30 hover:border-scan/50",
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
        <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-muted">
          <Upload className="h-4 w-4" />
        </span>
        <p className="text-[13px] text-ink">Drop a fingerprint image here</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
          png · jpg · webp · bmp
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" variant="subtle" onClick={() => inputRef.current?.click()}>
            <ImagePlus className="h-3.5 w-3.5" />
            Browse files
          </Button>
          {cameraState === "live" ? (
            <>
              <Button type="button" size="sm" variant="scan" onClick={shoot}>
                <Camera className="h-3.5 w-3.5" />
                Capture frame
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={stopCamera}>
                <X className="h-3.5 w-3.5" />
                Stop
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={startCamera}
              disabled={cameraState === "starting"}
            >
              {cameraState === "starting" ? <Spinner /> : <Video className="h-3.5 w-3.5" />}
              Use camera
            </Button>
          )}
        </div>
      </div>

      {cameraState === "live" ? (
        <div className="overflow-hidden rounded-lg border border-line">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-video w-full object-cover"
          />
        </div>
      ) : null}

      {cameraError ? (
        <p className="rounded-lg border border-warn/40 bg-warn/10 p-2.5 font-mono text-[10.5px] leading-relaxed text-warn">
          {cameraError}
        </p>
      ) : null}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="mono-label">bundled samples</p>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
            generated ridge maps
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {scanner.samplePrints.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => void scanner.loadSample(sample)}
              className={cn(
                "sweep group relative overflow-hidden rounded-lg border bg-canvas-deep/50 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 active:translate-y-0",
                scanner.sourceLabel === sample.label
                  ? "border-scan/70"
                  : "border-line hover:border-line-strong",
              )}
              title={sample.note}
            >
              <span className="relative block aspect-[4/5] w-full">
                <Image
                  src={sample.url}
                  alt={sample.label}
                  fill
                  sizes="120px"
                  className="object-cover opacity-90 transition-opacity group-hover:opacity-100"
                  unoptimized
                />
              </span>
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas to-transparent px-1.5 pb-1 pt-3 text-left font-mono text-[8.5px] uppercase leading-tight tracking-[0.06em] text-ink-muted">
                {sample.id.replace("sample-", "print ")}
              </span>
            </button>
          ))}
        </div>
      </div>

      {scanner.source ? (
        <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-2.5 py-2">
          <div className="min-w-0">
            <p className="truncate text-[12px] text-ink">{scanner.sourceLabel}</p>
            <p className="font-mono text-[9.5px] text-ink-faint">
              {scanner.source.width} x {scanner.source.height} px source ·{" "}
              {scanner.cropped?.width ?? 0} px square crop
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Badge tone="scan">local</Badge>
            <button
              type="button"
              onClick={scanner.clearSource}
              className="rounded p-1 text-ink-faint transition-colors hover:text-ink"
              aria-label="Clear capture"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
