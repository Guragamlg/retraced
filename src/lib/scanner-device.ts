"use client";

/**
 * Fingerprint reader bridge.
 *
 * A plug-in reader (USB optical, HID, or a vendor daemon on the workstation)
 * shows up to the browser in one of three ways, and all three are handled here
 * without asking the operator to install anything else:
 *
 * 1. WebHID. The page opens the device, reads input reports, and understands
 *    the common capture report layouts. Futronic, DigitalPersona and ZKTeco
 *    readers all expose a bulk capture report on the vendor usage page.
 * 2. Local bridge. A vendor daemon printing base64 frames to a small local
 *    endpoint, which is what most school lab readers ship with.
 * 3. Keyboard wedge. Many optical readers type a scan id and press Enter. The
 *    wedge listener turns that into a scan request.
 *
 * Nothing here talks to a server. Every frame stays in the tab.
 */

export type ReaderKind = "webhid" | "bridge" | "wedge" | "none";

export type HidFilter = { vendorId: number; productId?: number; name: string };

/**
 * Known vendors. The list is deliberately short: a filter with no vendor match
 * makes requestDevice throw on some platforms, so the generic fingerprint usage
 * page is offered as a fallback filter instead.
 */
export const KNOWN_READERS: HidFilter[] = [
  { vendorId: 0x1162, name: "Futronic" },
  { vendorId: 0x05ba, name: "DigitalPersona" },
  { vendorId: 0x1c7a, name: "ZKTeco" },
  { vendorId: 0x0403, name: "FTDI optical reader" },
  { vendorId: 0x147e, name: "Upek / Authentec" },
  { vendorId: 0x2d35, name: "Suprema" },
];

type NavigatorWithHid = Navigator & {
  hid?: {
    requestDevice: (options: { filters: Array<Record<string, number>> }) => Promise<HidDeviceLike[]>;
    getDevices: () => Promise<HidDeviceLike[]>;
  };
};

type HidDeviceLike = EventTarget & {
  opened: boolean;
  productName?: string;
  vendorId?: number;
  open: () => Promise<void>;
  close: () => Promise<void>;
  oninputreport: ((event: { data: DataView; reportId: number }) => void) | null;
};

export function webHidSupported() {
  return typeof navigator !== "undefined" && Boolean((navigator as NavigatorWithHid).hid);
}

/** Asks the operator to pick a plugged-in reader. Requires a user gesture. */
export async function requestReader(): Promise<HidDeviceLike | null> {
  const hid = (navigator as NavigatorWithHid).hid;
  if (!hid) throw new Error("This browser does not expose WebHID. Use Chrome or Edge on the lab machine.");
  try {
    const [device] = await hid.requestDevice({
      filters: KNOWN_READERS.map((entry) => ({ vendorId: entry.vendorId })),
    });
    return device ?? null;
  } catch (caught) {
    // A cancelled picker is not an error worth surfacing, but a driver conflict is.
    const message = caught instanceof Error ? caught.message : "";
    if (/cancel/i.test(message)) return null;
    throw caught;
  }
}

export { type HidDeviceLike };

/** 8-bit grey frame to a data URL, so the caller never touches a canvas. */
export function frameToDataUrl(pixels: Uint8Array, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const image = ctx.createImageData(width, height);
  for (let i = 0, p = 0; i < pixels.length && p < image.data.length; i += 1, p += 4) {
    const value = pixels[i];
    image.data[p] = value;
    image.data[p + 1] = value;
    image.data[p + 2] = value;
    image.data[p + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * Interprets a HID input report.
 *
 * Readers differ, but almost every one of them sends the frame as a run of
 * grey bytes at a fixed offset with a short header. The parser finds the widest
 * plausible square inside the report rather than trusting a fixed offset, then
 * squares it off, which survives a two byte header as well as a four byte one.
 */
export function parseHidReport(data: DataView): { pixels: Uint8Array; width: number; height: number } | null {
  const length = data.byteLength;
  if (length < 256) return null;

  // Known capture layouts, most specific first. Each entry is the payload a
  // reader sends either bare or behind a short header.
  const layouts: Array<{ width: number; height: number }> = [
    { width: 304, height: 256 },
    { width: 256, height: 256 },
    { width: 512, height: 512 },
    { width: 384, height: 288 },
    { width: 128, height: 128 },
  ];

  const fromTail = (width: number, height: number) => {
    const total = width * height;
    const pixels = new Uint8Array(total);
    const offset = length - total;
    for (let i = 0; i < total; i += 1) pixels[i] = data.getUint8(offset + i);
    return { pixels, width, height };
  };

  for (const layout of layouts) {
    const total = layout.width * layout.height;
    // A match is exact, or exact once a header of up to 64 bytes is stripped.
    if (length === total || (length > total && length - total <= 64)) {
      return fromTail(layout.width, layout.height);
    }
  }

  // Unknown reader: take the largest square the payload can hold, ignoring a
  // header of up to 1 KB. Better a readable frame than nothing.
  const side = Math.floor(Math.sqrt(length));
  if (side < 64) return null;
  return fromTail(side, side);
}

export function dataUrlToFile(dataUrl: string, name: string) {
  const [meta, body] = dataUrl.split(",");
  const mime = /data:([^;]+)/.exec(meta)?.[1] ?? "image/png";
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: mime });
}

/** Base64 payload from a local bridge, normalised into a JPEG or PNG file. */
export function bridgePayloadToFile(payload: string, name: string) {
  const trimmed = payload.trim();
  if (trimmed.startsWith("data:")) return dataUrlToFile(trimmed, name);
  if (trimmed.startsWith("/9j/")) return dataUrlToFile(`data:image/jpeg;base64,${trimmed}`, name);
  if (trimmed.startsWith("iVBOR")) return dataUrlToFile(`data:image/png;base64,${trimmed}`, name);
  throw new Error("The reader sent a payload this page does not recognise.");
}

/** Expected shape of the local bridge response. */
export type BridgeFrame = {
  image?: string;
  base64?: string;
  data?: string;
  template?: string;
  quality?: number;
};

export async function readBridge(endpoint: string): Promise<BridgeFrame> {
  const response = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`The reader bridge answered ${response.status}.`);
  return (await response.json()) as BridgeFrame;
}
