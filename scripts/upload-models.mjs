#!/usr/bin/env node
/**
 * Uploads the four model artefacts into the public Supabase `models` bucket.
 *
 * The workbench probes that bucket on load and switches both engines on the
 * moment the files are readable, so this script is the only manual step between
 * a fresh project and live in-browser inference.
 *
 * Usage:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SECRET_KEY=sb_secret_... \
 *   MODELS_DIR=./models \
 *   node scripts/upload-models.mjs
 *
 * Files, all required unless marked optional:
 *   light_model_q.onnx         MobileNetV2, input "input" [1,96,96,3], 9.33 MB
 *   heavy_model_q.onnx         ResNet50,    input "input" [1,128,128,3], 23.94 MB
 *   label_map.json             {"0": "S-0141", ...}
 *   ppt_metrics_report.json    optional benchmark report
 */

import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const BUCKET = process.env.MODELS_BUCKET ?? "models";
const DIR = process.env.MODELS_DIR ?? "./models";
const URL_BASE = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const FILES = [
  { name: "light_model_q.onnx", maxMb: 40, required: true },
  { name: "heavy_model_q.onnx", maxMb: 100, required: true },
  { name: "label_map.json", maxMb: 8, required: true },
  { name: "ppt_metrics_report.json", maxMb: 8, required: false },
];

const CONTENT_TYPES = {
  ".onnx": "application/octet-stream",
  ".json": "application/json",
};

function fail(message) {
  console.error(`[upload] ${message}`);
  process.exit(1);
}

function contentType(name) {
  const dot = name.lastIndexOf(".");
  return CONTENT_TYPES[name.slice(dot)] ?? "application/octet-stream";
}

if (!URL_BASE) fail("SUPABASE_URL is not set.");
if (!KEY) fail("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is not set.");

async function upload({ name, maxMb }) {
  const path = join(DIR, name);
  let info;
  try {
    info = await stat(path);
  } catch {
    return { name, skipped: true, reason: "not found" };
  }

  const mb = info.size / (1024 * 1024);
  if (mb > maxMb) {
    fail(`${name} is ${mb.toFixed(2)} MB, above the ${maxMb} MB sanity limit for this bucket.`);
  }

  const body = await readFile(path);
  const response = await fetch(
    `${URL_BASE}/storage/v1/object/${BUCKET}/${encodeURIComponent(name)}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${KEY}`,
        "content-type": contentType(name),
        "cache-control": "public, max-age=31536000, immutable",
        "x-upsert": "true",
      },
      body,
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    fail(`${name} upload rejected with ${response.status}: ${detail}`);
  }

  return { name, skipped: false, mb };
}

const results = [];
for (const file of FILES) {
  const result = await upload(file);
  results.push(result);
}

let uploaded = 0;
for (const result of results) {
  if (result.skipped) {
    const gap = FILES.find((f) => f.name === result.name)?.required ? "REQUIRED" : "optional";
    console.log(`[upload] skipped ${result.name} (${gap}, ${result.reason})`);
    continue;
  }
  uploaded += 1;
  console.log(`[upload] ${result.name} -> ${BUCKET} (${result.mb.toFixed(2)} MB)`);
}

const missingRequired = FILES.filter(
  (f) => f.required && results.some((r) => r.name === f.name && r.skipped),
);
if (missingRequired.length) {
  fail(`missing required artefacts: ${missingRequired.map((f) => f.name).join(", ")}`);
}

for (const { name } of FILES) {
  const head = await fetch(`${URL_BASE}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(name)}`, {
    method: "HEAD",
  });
  console.log(`[upload] verify ${name}: ${head.status}`);
}

console.log(`[upload] done, ${uploaded} object(s) written. The workbench picks them up on next load.`);
