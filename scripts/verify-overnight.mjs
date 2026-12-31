#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import Module from "node:module";
import ts from "typescript";
import { webcrypto } from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://retraced-nine.vercel.app";
const GLOBAL_CSS = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
if (!globalThis.crypto) globalThis.crypto = webcrypto;

// Load the checked-in TypeScript modules directly without a second matcher
// implementation or a browser bundler. Type-only imports disappear at emit.
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, ...rest) {
  const mapped = request.startsWith("@/") ? path.join(ROOT, "src", request.slice(2)) : request;
  return originalResolve.call(this, mapped, parent, ...rest);
};
Module._extensions[".ts"] = (module, filename) => {
  const output = ts.transpileModule(awaitlessRead(filename), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  module._compile(output, filename);
};

function awaitlessRead(filename) {
  // Kept synchronous because Node's module loader is synchronous.
  return readFileSync(filename, "utf8");
}

const { sealJson, openJson, fromBase64 } = requireTs("src/lib/vault/crypto.ts");
const { identifyInVault, preparePrint } = requireTs("src/lib/vault/templates.ts");
const { describeRidgePattern } = requireTs("src/lib/vault/descriptor.ts");
const { buildFingerprint, getFingerprint, PRINT_WIDTH, PRINT_HEIGHT } = requireTs("src/lib/fingerprint.ts");
const { applyCLAHE } = requireTs("src/lib/imaging.ts");
const { grayHistogram } = requireTs("src/lib/histogram.ts");

function requireTs(relativePath) {
  const require = Module.createRequire(import.meta.url);
  return require(path.join(ROOT, relativePath));
}

function syntheticPrint(seed) {
  const width = 160;
  const height = 160;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const theta = seed.baseAngle + seed.yBend * Math.sin(y / 31 + seed.phase) + seed.xBend * Math.cos(x / 37 + seed.phase);
      const phase = (x * Math.cos(theta) + y * Math.sin(theta)) / seed.spacing + seed.phase + 0.15 * Math.sin(x / 21) * Math.cos(y / 23);
      data[y * width + x] = Math.round(128 + 115 * Math.sin(2 * Math.PI * phase));
    }
  }
  return { width, height, data };
}

const FIXTURES = [
  { baseAngle: 0.1, yBend: 0.16, phase: 0.2, xBend: 0.14, spacing: 8 },
  { baseAngle: 0.65, yBend: 0.2, phase: 1.7, xBend: 0.12, spacing: 10 },
  { baseAngle: 1.1, yBend: 0.19, phase: 3.1, xBend: 0.18, spacing: 7 },
  { baseAngle: 1.48, yBend: 0.11, phase: 5.2, xBend: 0.14, spacing: 9 },
];

function verifyMinutiae() {
  const geometry = getFingerprint();
  const cases = [geometry, ...[1, 2, 3, 4, 5].map((seed) => buildFingerprint({ seed, quality: 0.9, wear: 0.1 }))];
  const points = cases.flatMap((entry) => entry.minutiae);
  const poreCount = cases.reduce((sum, entry) => sum + entry.pores.length, 0);
  const incipientCount = cases.reduce((sum, entry) => sum + entry.incipientRidges.length, 0);
  assert.ok(cases.every((entry) => entry.ridges.length > 0), "procedural prints need ridge paths");
  assert.ok(poreCount > 0 && incipientCount > 0, "Level 3 procedural previews need pore and incipient ridge detail");
  assert.ok(points.length > 0, "procedural prints need minutiae");
  const kindCounts = { ending: points.filter((point) => point.kind === "ending").length, bifurcation: points.filter((point) => point.kind === "bifurcation").length };
  assert.ok(kindCounts.ending > 0, "procedural fixtures must contain ridge endings");
  assert.ok(kindCounts.bifurcation > 0, "procedural fixtures must contain bifurcations");
  for (const point of points) {
    assert.ok(point.kind === "ending" || point.kind === "bifurcation", "minutia kind must be a supported class");
    assert.ok(point.x >= 0 && point.x <= PRINT_WIDTH && point.y >= 0 && point.y <= PRINT_HEIGHT, "minutia must sit within print bounds");
    assert.ok(Number.isFinite(point.angle), "minutia angle must be finite");
    assert.ok(Number.isInteger(point.ridgeIndex) && point.ridgeIndex >= 0 && point.ridgeIndex < geometry.ridges.length, "minutia ridge reference must resolve");
  }
  console.log(`PASS minutiae: ${points.length} points across six procedural seeds resolve within ${PRINT_WIDTH} × ${PRINT_HEIGHT} bounds (ending ${kindCounts.ending}, bifurcation ${kindCounts.bifurcation}); Level 3 preview has ${poreCount} pores and ${incipientCount} incipient paths`);
}

function verifyHistogram() {
  const width = 256; const height = 256; const data = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const ridge = Math.sin((x + 0.22 * y + 2.4 * Math.sin(y / 17)) / 3.4);
    data[y * width + x] = Math.round(116 + 14 * ridge + 2 * Math.sin(x / 29) * Math.cos(y / 31));
  }
  const raw = { width, height, data };
  const before = grayHistogram(raw, 64);
  const after = grayHistogram(applyCLAHE(raw, 2, 8).image, 64);
  assert.equal(before.bins.length, 64);
  assert.equal(after.bins.length, 64);
  assert.ok(after.spread > before.spread, `CLAHE must expand measured 5th to 95th percentile spread (${before.spread} -> ${after.spread})`);
  console.log(`PASS histogram: 64 bins, measured spread ${before.spread} to ${after.spread} after CLAHE`);
}

function luminance(hex) {
  const values = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = values.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function verifyStandaloneDeck() {
  const publicDeck = readFileSync(path.join(ROOT, "public/retraced-deck.html"), "utf8");
  const archiveDeck = readFileSync(path.join(ROOT, "retraced-deck.html"), "utf8");
  assert.equal(publicDeck, archiveDeck, "standalone deck copies must be byte-identical");
  assert.match(publicDeck, /Retraced v3\.2 · Build v3\.2\.0/);
  assert.equal([...publicDeck.matchAll(/<section class="slide(?: active)?"/g)].length, 12);
  assert.match(publicDeck, /function deckClahe\(input\)/);
  assert.match(publicDeck, /function histogram64\(canvas\)/);
  assert.match(publicDeck, /id="simHistogram"/);
  assert.match(publicDeck, /id="ftirContact"/);
  assert.match(publicDeck, /retraced-deck-sound/);
  assert.match(publicDeck, /Sound off/);
  const inlineScripts = [...publicDeck.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(inlineScripts.length > 0, "standalone deck must include its offline interaction code");
  for (const [, source] of inlineScripts) new Script(source, { filename: "retraced-deck.inline.js" });
  console.log("PASS standalone deck: synchronized offline copies, v3.2 build stamp, 12 slides, optical contact, computed histogram, optional sound, inline JavaScript syntax");
}

function verifyThemeContrast() {
  let minimum = Infinity;
  for (const theme of ["dark", "light", "high-contrast", "low-contrast"]) {
    const match = GLOBAL_CSS.match(new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]+)\\}`));
    assert.ok(match, `theme ${theme} token block must exist`);
    const tokens = Object.fromEntries([...match[1].matchAll(/--(canvas|surface|ink|ink-muted|ink-faint|scan):\s*(#[0-9a-f]{6})/gi)].map((entry) => [entry[1], entry[2]]));
    assert.ok(tokens.canvas && tokens.surface && tokens.ink && tokens["ink-muted"] && tokens["ink-faint"] && tokens.scan, `${theme} needs accessible text and surface tokens`);
    for (const surface of [tokens.canvas, tokens.surface]) {
      for (const text of [tokens.ink, tokens["ink-muted"], tokens["ink-faint"], tokens.scan]) {
        const values = [luminance(surface), luminance(text)].sort((a, b) => b - a);
        const ratio = (values[0] + 0.05) / (values[1] + 0.05);
        minimum = Math.min(minimum, ratio);
        assert.ok(ratio >= 4.5, `${theme} ${text} on ${surface} has ${ratio.toFixed(2)}:1 contrast`);
      }
    }
  }
  console.log(`PASS theme contrast: all four theme token pairs meet 4.5:1 (lowest sampled ${minimum.toFixed(2)}:1)`);
}

async function verifyCrypto() {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const clear = { subject: "Synthetic Subject 2", tiles: [1, 4, 9], private: true };
  const sealed = await sealJson(key, clear);
  const sealedAgain = await sealJson(key, clear);
  assert.equal(sealed.algorithm, "AES-256-GCM");
  assert.equal(fromBase64(sealed.iv).byteLength, 12, "GCM IV must be 96 bits");
  assert.notEqual(sealed.iv, sealedAgain.iv, "separate writes need distinct random IVs");
  assert.ok(!sealed.ciphertext.includes("Synthetic Subject 2"), "clear payload must not appear in ciphertext");
  assert.deepEqual(await openJson(key, sealed), clear, "valid ciphertext must round trip");

  const damagedBytes = fromBase64(sealed.ciphertext);
  damagedBytes[damagedBytes.length - 1] ^= 0x40;
  const damaged = { ...sealed, ciphertext: Buffer.from(damagedBytes).toString("base64") };
  await assert.rejects(() => openJson(key, damaged), "ciphertext tampering must fail authentication");

  const wrongKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  await assert.rejects(() => openJson(wrongKey, sealed), "a different vault key must not open the payload");
  console.log("PASS crypto: AES-256-GCM round trip, unique 96-bit IV, tamper rejection, wrong-key rejection");
}

async function verifyMatcher() {
  const subjects = FIXTURES.slice(0, 3).map((fixture, index) => {
    const gray = syntheticPrint(fixture);
    const { enhanced } = preparePrint(gray, null);
    return {
      row: { id: `synthetic-${index + 1}`, display_name: `Synthetic Subject ${index + 1}` },
      template: { descriptor: describeRidgePattern(enhanced), signature: [], thumbnail: "" },
    };
  });

  for (let index = 0; index < subjects.length; index += 1) {
    const result = await identifyInVault(subjects, { gray: syntheticPrint(FIXTURES[index]), mask: null });
    assert.equal(result.identifiedAs, subjects[index].row.display_name, `subject ${index + 1} must rank and identify itself`);
    assert.equal(result.ranked[0].id, subjects[index].row.id, `subject ${index + 1} must lead the ranked vault`);
    assert.ok(result.ranked[0].score >= 0.8, "positive needs the project score threshold");
  }

  const stranger = await identifyInVault(subjects, { gray: syntheticPrint(FIXTURES[3]), mask: null });
  assert.equal(stranger.identifiedAs, null, "stranger must not be named as a vault member");
  assert.equal(stranger.rejected, true);
  assert.equal(stranger.reason, "below-threshold");
  assert.equal(stranger.ranked.length, 3);
  console.log("PASS matcher: project identifyInVault ranks and recognizes three synthetic subjects and rejects a stranger");
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const address = server.address();
  await new Promise((resolve) => server.close(resolve));
  return address.port;
}

async function waitFor(check, label, timeoutMs = 25_000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${label} did not become ready${lastError ? `: ${lastError.message}` : ""}`);
}

async function stop(child) {
  if (!child || child.exitCode !== null) return;
  child.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => child.once("exit", resolve)),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

async function verifyScannerBridge() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "retraced-bridge-check-"));
  const port = await freePort();
  const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=", "base64");
  await writeFile(path.join(directory, "synthetic.png"), image);
  const child = spawn(process.execPath, [path.join(ROOT, "scripts/scanner-bridge.mjs")], {
    cwd: ROOT,
    env: { ...process.env, SCANNER_SCAN_DIR: directory, SCANNER_BRIDGE_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
  try {
    const url = `http://127.0.0.1:${port}/latest-scan`;
    await waitFor(async () => (await fetch(url)).status === 200, "scanner bridge");

    const allowed = await fetch(url, { headers: { Origin: ORIGIN } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get("access-control-allow-origin"), ORIGIN);
    assert.equal(allowed.headers.get("access-control-allow-private-network"), "true");
    const payload = await allowed.json();
    assert.equal(payload.fileName, "synthetic.png");
    assert.equal(payload.bytes, image.byteLength);
    assert.equal(Buffer.from(payload.image.split(",")[1], "base64").byteLength, image.byteLength);

    const blocked = await fetch(url, { headers: { Origin: "https://untrusted.invalid" } });
    assert.equal(blocked.status, 403, "untrusted browser origins must be blocked");
    const preflight = await fetch(url, { method: "OPTIONS", headers: { Origin: ORIGIN, "Access-Control-Request-Private-Network": "true" } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
    const wrongMethod = await fetch(url, { method: "POST", headers: { Origin: ORIGIN } });
    assert.equal(wrongMethod.status, 404, "bridge must not accept writes");
    const wrongPath = await fetch(`${url}?file=../../private.png`, { headers: { Origin: ORIGIN } });
    assert.equal(wrongPath.status, 404, "bridge must not accept caller-selected file paths");
    const noOrigin = await fetch(url);
    assert.equal(noOrigin.status, 200, "local command-line clients may read the latest fixture");
    console.log("PASS scanner bridge: loopback read, allowed origin/PNA, correct fixture bytes, untrusted origin denied");
  } catch (error) {
    if (child.exitCode !== null) throw new Error(`${error.message}\nBridge log:\n${logs}`);
    throw error;
  } finally {
    await stop(child);
    await rm(directory, { recursive: true, force: true });
  }
}

async function verifyRoutesAndAssets() {
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: ROOT,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitFor(async () => {
      const response = await fetch(base);
      return response.status === 200;
    }, "production Next server");

    for (const route of ["/", "/studio?mode=live-test", "/lab", "/security", "/dashboard", "/login", "/signup", "/brief", "/deck", "/retraced-deck.html"]) {
      const response = await fetch(`${base}${route}`, { redirect: "manual" });
      assert.equal(response.status, 200, `${route} should return 200 (received ${response.status})`);
      const body = await response.text();
      assert.ok(body.length > 300, `${route} should have a rendered document`);
      if (route === "/brief") assert.match(body, /Judge Technical Brief|Judge brief/);
      if (route === "/lab") { assert.match(body, /Forensic Lab/); assert.match(body, /Multi-hazard arena/); assert.match(body, /Crossing-number candidates/); assert.doesNotMatch(body, /getUserMedia/); }
      if (route === "/security") { assert.match(body, /Threat model and limits/); assert.match(body, /Try tampering with the seal/); }
      if (route.startsWith("/studio")) assert.match(body, /Clean enroll, damaged test, blind reveal/, "mode query must render the guided test in initial HTML");
      if (route === "/deck") assert.match(body, /id="slide-12"/);
    }

    const assets = [
      ["/manifest.webmanifest", "application/manifest+json"],
      ["/samples/sample-06.jpg", "image/jpeg"],
      ["/ort/1/ort-wasm-simd-threaded.jsep.wasm", "application/wasm"],
    ];
    for (const [asset, contentType] of assets) {
      const response = await fetch(`${base}${asset}`);
      assert.equal(response.status, 200, `${asset} must be served`);
      assert.ok((response.headers.get("content-type") ?? "").includes(contentType), `${asset} content type must include ${contentType}`);
      assert.ok((await response.arrayBuffer()).byteLength > 0, `${asset} must not be empty`);
    }

    const callback = await fetch(`${base}/auth/callback?next=https%3A%2F%2Fevil.invalid`, { redirect: "manual" });
    assert.equal(callback.status, 307);
    assert.equal(new URL(callback.headers.get("location")).pathname, "/login");
    assert.equal(new URL(callback.headers.get("location")).searchParams.get("error"), "missing_code");
    const callbackTarget = new URL(callback.headers.get("location"));
    assert.ok(["localhost", "127.0.0.1"].includes(callbackTarget.hostname), "callback redirect must stay on loopback");
    assert.equal(callbackTarget.port, String(port));

    const signout = await fetch(`${base}/auth/signout`, { method: "POST", redirect: "manual" });
    assert.equal(signout.status, 307);
    const signoutTarget = new URL(signout.headers.get("location"));
    assert.ok(["localhost", "127.0.0.1"].includes(signoutTarget.hostname), "signout redirect must stay on loopback");
    assert.equal(signoutTarget.port, String(port));
    assert.equal(signoutTarget.pathname, "/");
    console.log("PASS routes/assets: ten routes including lab/security, manifest/sample/ONNX WASM and same-origin auth redirects");
  } catch (error) {
    if (child.exitCode !== null) throw new Error(`${error.message}\nNext log:\n${logs}`);
    throw error;
  } finally {
    await stop(child);
  }
}

verifyStandaloneDeck();
verifyThemeContrast();
verifyMinutiae();
verifyHistogram();
await verifyCrypto();
await verifyMatcher();
await verifyScannerBridge();
await verifyRoutesAndAssets();
console.log("Overnight verification passed. Browser interaction and visual checks remain separate.");
