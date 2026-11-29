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
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "node_modules", "onnxruntime-web", "dist");
// Version qualified on purpose. The unqualified /ort/ path was served as a 404
// with a one day cache header by the deploy that did not have these files yet,
// and a browser keeps a failed dynamic import for the life of the tab and its
// module map beyond it. A new directory means a URL no browser has ever seen,
// and the next version bump gets a fresh one again.
//
// Keep this in sync with ORT_WASM_PATH in src/lib/inference.ts. The build below
// refuses to run if the two disagree, because a mismatch means the page asks
// for a directory nothing was copied into.
const RUNTIME_VERSION = "1";
const target = path.join(root, "public", "ort", RUNTIME_VERSION);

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

  // The loader is the other half of this contract.
  const loader = readFileSync(path.join(root, "src", "lib", "inference.ts"), "utf8");
  const declared = /ORT_WASM_PATH\s*=\s*"(\/ort\/[^"]*\/)"/.exec(loader)?.[1];
  if (declared !== `/ort/${RUNTIME_VERSION}/`) {
    console.error(
      `[ort] ORT_WASM_PATH is ${declared ?? "missing"} but this script copies to /ort/${RUNTIME_VERSION}/`,
    );
    process.exitCode = 1;
    return;
  }

  const entries = await readdir(source);
  const copied = [];
  for (const entry of entries) {
    if (!RUNTIME_EXTENSIONS.some((extension) => entry.endsWith(extension))) continue;
    const from = path.join(source, entry);
    const info = await stat(from);
    if (!info.isFile()) continue;
    const to = path.join(target, entry);
    // Skip a file that is already byte identical. A warm install cache can run
    // this three times in a row, and re copying thirty megabytes each time is
    // pure build time for no benefit.
    if (existsSync(to) && (await stat(to)).size === info.size) {
      const [fromBytes, toBytes] = await Promise.all([
        readFile(from),
        readFile(to),
      ]);
      if (fromBytes.equals(toBytes)) {
        copied.push(entry);
        continue;
      }
    }
    await copyFile(from, to);
    copied.push(entry);
  }

  // A manifest so a deployment can be checked against the installed package
  // without downloading a thirty megabyte binary to look.
  const version = await packageVersion();
  await writeFile(
    path.join(target, "manifest.json"),
    `${JSON.stringify({ onnxruntimeWeb: version, path: `/ort/${RUNTIME_VERSION}/`, files: copied.sort() }, null, 2)}\n`,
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

  // And prove the file this build will actually serve is on disk, because the
  // failure mode here is silent: the page only complains at the first scan.
  for (const file of required) {
    if (!existsSync(path.join(target, file))) {
      console.error(`[ort] ${file} is not on disk at ${path.join(target, file)}`);
      process.exitCode = 1;
      return;
    }
  }

  console.log(`[ort] copied ${copied.length} runtime files into public/ort/${RUNTIME_VERSION} (onnxruntime-web ${version})`);
}

main().catch((error) => {
  console.error("[ort] copy failed", error);
  process.exitCode = 1;
});
