// Copies the ONNX Runtime Web runtime binaries into public/ort so the browser
// can load them from our own origin. Runs on postinstall, so local dev and
// Vercel production both get the same files.
import { cp, mkdir, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "node_modules", "onnxruntime-web", "dist");
const target = path.join(root, "public", "ort");

// The single-threaded SIMD build. Multithreaded and JSEP variants are
// intentionally excluded: they triple the deployed size for no gain here.
const RUNTIME_FILES = new Set(["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]);

async function main() {
  if (!existsSync(source)) {
    console.warn("[ort] onnxruntime-web is not installed yet, skipping copy.");
    return;
  }
  await mkdir(target, { recursive: true });
  const entries = await readdir(source);
  let copied = 0;
  for (const entry of entries) {
    const from = path.join(source, entry);
    const info = await stat(from);
    if (!info.isFile()) continue;
    // The runtime loads this pair at run time from ort.env.wasm.wasmPaths:
    // the glue module is imported dynamically, then the binary is fetched.
    if (!RUNTIME_FILES.has(entry)) continue;
    await cp(from, path.join(target, entry));
    copied += 1;
  }
  console.log(`[ort] copied ${copied} runtime files into public/ort`);
}

main().catch((error) => {
  console.error("[ort] copy failed", error);
  process.exitCode = 1;
});
