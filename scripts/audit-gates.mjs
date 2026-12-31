import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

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
const xray = read("src/components/studio/optical-xray.tsx");
const benchmark = read("src/components/benchmark/local-cpu-benchmark.tsx");
const forensicLab = read("src/components/lab/forensic-lab.tsx");
const securityCenter = read("src/components/security/security-center.tsx");
const homepage = read("src/app/page.tsx");
const brief = read("src/app/brief/page.tsx");
const briefQr = read("src/components/brief/brief-qr.tsx");
const globals = read("src/app/globals.css");
const authShell = read("src/components/auth/auth-shell.tsx");
const authForm = read("src/components/auth/auth-form.tsx");
const studioPage = read("src/app/studio/page.tsx");
const tenFinger = read("src/components/studio/ten-finger-enrollment.tsx");
const qualityRadar = read("src/components/studio/quality-radar.tsx");
const realisticHand = read("src/components/studio/realistic-optical-hand.tsx");
const dashboard = read("src/components/dashboard/dashboard-client.tsx");
const header = read("src/components/site-header.tsx");
const footer = read("src/components/site-footer.tsx");
const commandPalette = read("src/components/command-palette.tsx");
const routeMotion = read("src/components/motion/route-motion.tsx");
const overnight = read("scripts/verify-overnight.mjs");
const packageJson = read("package.json");
const deckFiles = ["public/retraced-deck.html", "retraced-deck.html"];

function walkUiSource(directory) {
  return readdirSync(new URL(`../${directory}`, import.meta.url), { withFileTypes: true }).flatMap((entry) => {
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return walkUiSource(relative);
    return entry.isFile() && (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) ? [relative] : [];
  });
}

assert.equal(deck, deckCopy, "public and root deck copies must stay synchronized");
for (const required of ['id="slide-12"', 'data-theme="paper"', 'data-theme="contrast"', 'data-theme="low"', "PRESENTER_NOTES", "EXPERT_REVIEW_CONFIG", "sealSample", "revealSample", "function setStageOpen(open)", "aria-controls=\"stagePanel\"", "playsinline", "Launch Guided Live Test", "Retraced v3.2 · Optical study", "href=\"/lab\"", "href=\"/security\"", "href=\"/brief\"", "k==='c'", "k==='l'", "k==='p'", "k==='n'", "getUserMedia", "audioLoop()"]) {
  assert.ok(deck.includes(required), `deck is missing ${required}`);
}
assert.equal([...deck.matchAll(/<section class="slide(?: active)?"/g)].length, 12, "deck must retain twelve slides");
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

// Phase 2: the X-Ray canvases and device benchmark must use project operations,
// not canned timings. ONNX is timed only after a real cached or loaded session.
assert.match(xray, /applyCLAHE|enhanced/);
assert.match(xray, /describeRidgePattern|coherence/);
assert.match(xray, /onKeyDown=\{moveTileWithKeys\}/);
assert.match(xray, /tabIndex=\{enhanced \? 0 : -1\}/);
assert.match(studioPage, /searchParams/);
assert.match(studioPage, /initialLiveTestMode/);
for (const route of ["/studio", "/lab", "/security", "/dashboard", "/deck", "/brief"]) assert.ok(header.includes(`href: \"${route}\"`) || commandPalette.includes(`href: \"${route}\"`), `navigation should include ${route}`);
assert.ok(header.includes("Live Judge Test") && commandPalette.includes("metaKey || event.ctrlKey"));
assert.ok(header.includes("layoutId=\"primary-nav-active\"") && header.includes("SPRING_OPTICAL"));
assert.ok(read("src/lib/motion.ts").includes("stiffness: 190") && read("src/lib/motion.ts").includes("damping: 28"));
assert.ok(routeMotion.includes("AnimatePresence") && routeMotion.includes("useReducedMotion") && routeMotion.includes("opacity") && routeMotion.includes("y:"), "route motion must use GPU-safe properties and honor reduced motion");
assert.ok(commandPalette.includes("retraced:run-benchmark") && commandPalette.includes("retraced:start-tour"));
assert.ok(homepage.includes("HeroStory") && homepage.includes("ExclusionSimulator") && homepage.includes("OriginalPipelineStrip") && homepage.includes("InteractivePipelineStrip"));
assert.match(globals, /html:has\(\.homepage-scroll\)\s*\{[^}]*scroll-snap-type:\s*y proximity/);
assert.match(globals, /\.homepage-scroll > section\s*\{[^}]*scroll-snap-stop:\s*normal/);
assert.ok(forensicLab.includes("applyCLAHE") && forensicLab.includes("describeRidgePattern") && forensicLab.includes("compareDescriptors"));
assert.doesNotMatch(forensicLab, /getUserMedia|mediaDevices/);
assert.ok(forensicLab.includes("Multi-hazard arena") && forensicLab.includes("Open image"));
assert.ok(forensicLab.includes("extractCandidateMinutiae") && forensicLab.includes("Crossing-number candidates"));
assert.ok(securityCenter.includes("crypto.subtle.encrypt") && securityCenter.includes("tamperRejected") && securityCenter.includes("wrongKeyRejected"));
assert.ok(securityCenter.includes("Threat model and limits") && securityCenter.includes("strict row-level security"));
assert.ok(footer.includes("Retraced v3.2 · Build") && footer.includes("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA"));
assert.ok(brief.includes("Retraced v3.2 · Build") && brief.includes("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA"));
assert.ok(brief.includes("Computed 64-bin histogram") && brief.includes("rendered preview buffer"));
assert.ok(deck.includes("function deckClahe(input)") && deck.includes("id=\"simHistogram\""));
assert.ok(deck.includes("id=\"ftirContact\"") && deck.includes("sapphire-platen") && deck.includes("handPress"));
assert.ok(deck.includes("Sound off") && deck.includes("retraced-deck-sound"));
assert.ok(tenFinger.includes("Left thumb") && tenFinger.includes("Right little") && tenFinger.includes("sealJson"));
assert.match(studioWorkspace, /Full Workbench/);
assert.match(studioWorkspace, /Share QR/);
assert.match(studioWorkspace, /QualityRadar/);
assert.ok(realisticHand.includes("sapphire-platen") && realisticHand.includes("ftir-contact") && realisticHand.includes("hand-sculpt-press"));
assert.match(globals, /@keyframes latent-decay/);
assert.doesNotMatch(realisticHand, /getUserMedia|mediaDevices/);
assert.doesNotMatch(studioWorkspace, /getUserMedia|mediaDevices/);
assert.match(overnight, /verifyMinutiae/);
assert.ok(qualityRadar.includes("<svg") && qualityRadar.includes("not a match confidence score"));
assert.ok(dashboard.includes("/vault") && dashboard.includes("LocalCpuBenchmark") && dashboard.includes("Search subject, label or status"));
assert.match(benchmark, /applyCLAHE\(sample\.gray/);
assert.match(benchmark, /describeRidgePattern\(enhanced\)/);
assert.match(benchmark, /crypto\.subtle\.encrypt/);
assert.match(benchmark, /crypto\.subtle\.decrypt/);
assert.match(benchmark, /cachedSession\(id\)/);
assert.match(benchmark, /No local cached session was available/);
assert.match(brief, /@page\s*\{\s*size:\s*A4 portrait/);
assert.match(brief, /AES-256-GCM/);
assert.match(brief, /UN SDG 10/);
assert.match(brief, /Retraced v3\.2 · Build/);
for (const route of ["/lab", "/security", "/studio?mode=live-test", "/dashboard"]) assert.ok(brief.includes(route), `brief should link ${route}`);
assert.ok(briefQr.includes("<svg") && briefQr.includes("<path"), "brief QR must be inline SVG");
assert.ok(deck.includes("/studio?mode=live-test"), "deck needs guided Live Test links");
assert.doesNotMatch(globals, /-webkit-mask-image|(?<!webkit-)mask-image|mask-composite/i, "app styles must not use CSS masks");
assert.match(globals, /@media \(max-width: 720px\), \(pointer: coarse\)[\s\S]*?backdrop-filter: none/);
assert.ok(authShell.includes("SIMPLE_CLAIMS") && authShell.includes("simpleTitle"), "auth shell needs Simple Language copy");
assert.ok(authForm.includes("useCopy()") && authForm.includes("simple ? \"Please check your details"), "auth form needs Simple Language copy");
assert.ok(packageJson.includes("verify:overnight") && overnight.includes("identifyInVault") && overnight.includes("sealJson"));
assert.ok(overnight.includes("synthetic.png") && overnight.includes("untrusted.invalid") && overnight.includes("ort-wasm-simd-threaded.jsep.wasm"));

// Check visible app/deck copy across all TSX routes and components. Strip
// comments first; zero en/em dashes and the banned filler list are policy.
const uiSources = [...walkUiSource("src/app"), ...walkUiSource("src/components"), ...walkUiSource("src/lib"), ...deckFiles];
for (const path of uiSources) {
  const source = read(path)
    .replace(/{\/\*[\s\S]*?\*\/}/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|\s)\/\/[^\n]*/g, "$1 ");
  assert.ok(!/[\u2013\u2014]/.test(source), `${path} contains an en/em dash`);
  assert.ok(!banned.test(source), `${path} contains banned filler wording`);
}

console.log("Audit gates passed: deck parity/editorial/privacy, guided live test, X-Ray pipeline, measured local CPU benchmark, printable brief, threshold explorer, threat model, occlusion simulation, local AES-GCM persistence, matching pipeline, offline shell, and loopback scanner bridge.");
