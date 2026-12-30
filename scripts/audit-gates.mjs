import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const deck = read("public/retraced-deck.html");
const deckCopy = read("retraced-deck.html");
const crypto = read("src/lib/vault/crypto.ts");
const templates = read("src/lib/vault/templates.ts");
const bridge = read("scripts/scanner-bridge.mjs");
const worker = read("public/sw.js");
const thresholdExplorer = read("src/components/landing/threshold-explorer.tsx");
const threatModel = read("src/components/controls-drawer.tsx");
const occlusionCurve = read("src/components/studio/occlusion-survival-curve.tsx");
const liveTest = read("src/components/studio/live-test-mode.tsx");
const studioWorkspace = read("src/components/studio/studio-workspace.tsx");
const vaultSource = read("src/components/vault/vault-source.tsx");

assert.equal(deck, deckCopy, "public and root deck copies must stay synchronized");
for (const required of ['id="slide-12"', 'data-theme="paper"', 'data-theme="contrast"', 'data-theme="low"', "PRESENTER_NOTES", "EXPERT_REVIEW_CONFIG", "sealSample", "revealSample"]) {
  assert.ok(deck.includes(required), `deck is missing ${required}`);
}
assert.ok(worker.includes("/deck") && worker.includes("/retraced-deck.html"), "deck routes must be in the offline shell");

// Enforce the presentation's no-dash and banned-copy rules on page text plus
// authored JS strings. Strip non-rendered markup before checking visible HTML.
const visible = deck
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, " ");
const banned = /\b(?:leverage|seamless|empower|unlock|robust|actionable|data-driven|solutions|testament|landscape|delve|elevate)\b/i;
assert.ok(!/[\u2013\u2014]/.test(visible), "visible deck copy must not use en/em dashes");
assert.ok(!banned.test(visible), "visible deck copy contains banned filler wording");
assert.ok(!/mask-image|backdrop-filter/i.test(deck), "deck must avoid masks and backdrop blur layers");

// Privacy invariants: Web Crypto AES-256-GCM, fresh 96-bit IVs, browser-local
// key storage, and a persisted row that carries ciphertext but no raw key.
assert.match(crypto, /generateKey\(\{\s*name:\s*"AES-GCM",\s*length:\s*256\s*\}/);
assert.match(crypto, /getRandomValues\(new Uint8Array\(12\)\)/);
assert.match(crypto, /indexedDB\.open\(DB_NAME/);
assert.match(templates, /ciphertext:\s*sealed\.ciphertext/);
assert.match(templates, /iv:\s*sealed\.iv/);
assert.doesNotMatch(templates.slice(templates.indexOf("const row = {"), templates.indexOf("const { data, error }")), /rawKey|vaultKey|keyBytes/i);
assert.match(templates, /preparePrint\(input\.gray/);
assert.match(templates, /describeRidgePattern\(enhanced\)/);

// The bridge serves on loopback only and has explicit origin filtering.
assert.match(bridge, /127\.0\.0\.1/);
assert.match(bridge, /SCANNER_BRIDGE_ORIGINS/);
assert.match(bridge, /Access-Control-Allow-Origin/);
assert.doesNotMatch(bridge, /0\.0\.0\.0/);

for (const [name, source] of [["threshold explorer", thresholdExplorer], ["security drawer", threatModel], ["occlusion curve", occlusionCurve], ["live test", liveTest], ["studio workspace", studioWorkspace], ["vault capture", vaultSource]]) {
  assert.ok(!/[\u2013\u2014]/.test(source), `${name} must not contain en/em dashes`);
  assert.ok(!banned.test(source), `${name} contains banned filler wording`);
}
assert.ok(thresholdExplorer.includes("ISO/IEC 19795") && thresholdExplorer.includes("False accept rate") && thresholdExplorer.includes("False reject rate"));
assert.ok(threatModel.includes("AES-256-GCM") && threatModel.includes("96-bit IV") && threatModel.includes("presentation-attack resistance"));
assert.ok(occlusionCurve.includes("const OCCLUSION = [0, 10, 20, 30, 40, 50, 60]") && occlusionCurve.includes("Run occlusion test"));
assert.ok(studioWorkspace.includes('searchParams.set("mode", "live-test")') && studioWorkspace.includes("LiveTestMode"));
assert.ok(liveTest.includes("identifyInVault") && liveTest.includes("sealJson") && liveTest.includes("openJson"));
assert.ok(liveTest.includes("AES-256-GCM") && liveTest.includes("DamageCanvas") && liveTest.includes("Download forensic receipt"));
assert.doesNotMatch(liveTest, /getUserMedia|mediaDevices/);
assert.ok(vaultSource.includes("readBridge") && vaultSource.includes("document.addEventListener(\"paste\""));

console.log("Audit gates passed: deck parity/editorial/privacy, guided live test, threshold explorer, threat model, occlusion simulation, local AES-GCM persistence, matching pipeline, offline shell, and loopback scanner bridge.");
