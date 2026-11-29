// Copies the ONNX Runtime Web runtime binaries into public/ort so the browser
// loads them from our own origin. Runs on postinstall, so local dev and Vercel
// production always get the exact files that match the installed
// onnxruntime-web version.
//
// Every .mjs and .wasm in dist is copied, not a hand picked pair. The package
// resolves to ort.bundle.min.mjs, and that bundle dynamically imports the
// jsep build (ort-wasm-simd-threaded.jsep.mjs), not the plain one. Picking the
// files by hand is what produced "Failed to fetch dynamically imported module"
// in production while it worked locally.
import { copyFile, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "node_modules", "onnxruntime-web", "dist");
const target = path.join(root, "public", "ort");

/** The files the runtime resolves through ort.env.wasm.wasmPaths. */
const RUNTIME_EXTENSIONS = [".mjs", ".wasm"];

async function packageVersion() {
  try {
    const manifest = path.join(root, "node_modules", "onnxruntime-web", "package.json");
    return JSON.parse(readFileSync(manifest, "utf8")).version ?? "unknown";
  } catch {
    return "unknown";
  }
}

async function main() {
  if (!existsSync(source)) {
    console.warn("[ort] onnxruntime-web is not installed yet, skipping copy.");
    return;
  }

  await mkdir(target, { recursive: true });

  const entries = await readdir(source);
  const copied = [];
  for (const entry of entries) {
    if (!RUNTIME_EXTENSIONS.some((extension) => entry.endsWith(extension))) continue;
    const from = path.join(source, entry);
    const info = await stat(from);
    if (!info.isFile()) continue;
    await copyFile(from, path.join(target, entry));
    copied.push(entry);
  }

  // A manifest so a deployment can be checked against the installed package
  // without downloading a thirty megabyte binary to look.
  const version = await packageVersion();
  await writeFile(
    path.join(target, "manifest.json"),
    `${JSON.stringify({ onnxruntimeWeb: version, files: copied.sort() }, null, 2)}\n`,
  );

  // The bundle imports the jsep pair by name. If it is not here, the page will
  // fail at the first inference, so say so loudly at build time instead.
  const required = ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"];
  const missing = required.filter((file) => !copied.includes(file));
  if (missing.length) {
    console.error(`[ort] missing runtime files: ${missing.join(", ")}`);
    process.exitCode = 1;
    return;
  }

  console.log(`[ort] copied ${copied.length} runtime files into public/ort (onnxruntime-web ${version})`);
}

main().catch((error) => {
  console.error("[ort] copy failed", error);
  process.exitCode = 1;
});
