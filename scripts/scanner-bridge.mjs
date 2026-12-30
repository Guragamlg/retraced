#!/usr/bin/env node
/**
 * Local-only bridge for USB fingerprint readers that save captures to a folder.
 *
 * Usage:
 *   SCANNER_SCAN_DIR="/path/to/scans" node scripts/scanner-bridge.mjs
 *   # optional port override: SCANNER_BRIDGE_PORT=8765
 *
 * The page requests /latest-scan only after the operator clicks Read. The
 * daemon binds to loopback, accepts only the latest supported image, and never
 * persists, uploads, or forwards a capture anywhere else.
 */
import { createServer } from "node:http";
import { watch as watchDirectory } from "node:fs";
import { readdir, stat, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scanDir = path.resolve(process.env.SCANNER_SCAN_DIR || path.join(ROOT, "scanner-inbox"));
const port = Number(process.env.SCANNER_BRIDGE_PORT || 8765);
const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
  "https://retraced-nine.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  ...(process.env.SCANNER_BRIDGE_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean),
]);
const TYPES = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".bmp", "image/bmp"],
]);

function corsHeaders(request) {
  const requestOrigin = request.headers.origin;
  const origin = requestOrigin ? (ALLOWED_ORIGINS.has(requestOrigin) ? requestOrigin : "null") : "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Private-Network": "true",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  };
}

async function latestImage() {
  const entries = await readdir(scanDir, { withFileTypes: true });
  const files = await Promise.all(entries.filter((entry) => entry.isFile()).map(async (entry) => {
    const absolute = path.join(scanDir, entry.name);
    const extension = path.extname(entry.name).toLowerCase();
    const mime = TYPES.get(extension);
    if (!mime) return null;
    try {
      const info = await stat(absolute);
      if (!info.isFile() || info.size < 1 || info.size > MAX_BYTES) return null;
      return { absolute, name: entry.name, mime, mtimeMs: info.mtimeMs };
    } catch {
      return null;
    }
  }));
  const latest = files.filter(Boolean).sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
  if (!latest) return null;
  const bytes = await readFile(latest.absolute);
  return {
    image: `data:${latest.mime};base64,${bytes.toString("base64")}`,
    fileName: latest.name,
    mimeType: latest.mime,
    capturedAt: new Date(latest.mtimeMs).toISOString(),
    bytes: bytes.byteLength,
  };
}

await mkdir(scanDir, { recursive: true });
let snapshot = null;
let refreshTimer = null;
async function refreshSnapshot() {
  snapshot = await latestImage();
  return snapshot;
}
const watcher = watchDirectory(scanDir, () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => void refreshSnapshot().catch(() => undefined), 350);
});
void refreshSnapshot().catch(() => undefined);

const server = createServer(async (request, response) => {
  const headers = corsHeaders(request);
  const origin = request.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    response.writeHead(403, headers).end(JSON.stringify({ error: "Origin is not allowed. Add it to SCANNER_BRIDGE_ORIGINS if this is your trusted Retraced host." }));
    return;
  }
  const host = (request.headers.host || "").toLowerCase();
  if (!(host.startsWith("127.0.0.1:") || host.startsWith("localhost:") || host === "127.0.0.1" || host === "localhost")) {
    response.writeHead(403, headers).end(JSON.stringify({ error: "Loopback requests only." }));
    return;
  }
  if (request.method === "OPTIONS" && request.url === "/latest-scan") {
    response.writeHead(204, headers).end();
    return;
  }
  if (request.method !== "GET" || request.url !== "/latest-scan") {
    response.writeHead(404, headers).end(JSON.stringify({ error: "Use GET /latest-scan." }));
    return;
  }
  try {
    const image = await refreshSnapshot();
    if (!image) {
      response.writeHead(404, headers).end(JSON.stringify({ error: `No PNG, JPG, WEBP, or BMP scan under ${scanDir}.` }));
      return;
    }
    response.writeHead(200, headers).end(JSON.stringify(image));
  } catch (error) {
    response.writeHead(500, headers).end(JSON.stringify({ error: error instanceof Error ? error.message : "Scan read failed." }));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Retraced local scanner bridge listening at http://127.0.0.1:${port}/latest-scan`);
  console.log(`Watching latest saved image in ${scanDir}`);
  console.log("This bridge binds to loopback and only serves supported images on demand.");
});

function shutdown() {
  clearTimeout(refreshTimer);
  watcher.close();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
