# Retraced

Browser-side fingerprint verification for the Edge Biometrics Lab at GEMS Millennium School, Sharjah.

Two quantized ONNX models run on the visitor's own CPU through ONNX Runtime Web. A print arrives from a plugged-in USB or optical reader, is revealed onto an illustration of a hand, then decoded, equalised with CLAHE and turned into a tensor inside the tab. Only a decision, a confidence value and a timing ever reach the database.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS v4
- Supabase: auth (Google, Microsoft, email), Postgres with row level security, public `models` storage bucket
- ONNX Runtime Web (single threaded SIMD WebAssembly)
- WebHID for plug-in readers, with a local bridge for vendor daemons
- Framer Motion for the scroll choreography, procedural SVG for the fingerprint geometry

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Scroll story, architecture, embedded scanner, benchmarks |
| `/studio` | The scanner: reader or file, hand reveal, dual engine inference, printable receipt |
| `/dashboard` | Authenticated ledger, subject directory, exports, benchmarks |
| `/login`, `/signup` | OAuth and email authentication |
| `/auth/callback` | Supabase code exchange |

## Scanning hardware

There is no camera path in this project. A print reaches the page in one of four ways:

| Source | How it works |
| --- | --- |
| WebHID reader | `Connect reader` opens the device once, then every finger placement streams a capture report. Chrome and Edge expose this. |
| Local bridge | Set `SCANNER_SCAN_DIR` to the reader's capture folder and run `node scripts/scanner-bridge.mjs`. Studio reads the newest image from `http://127.0.0.1:8765/latest-scan` on demand. The bridge binds to loopback and restricts CORS to the production host and local development; set `SCANNER_BRIDGE_ORIGINS` to add a trusted origin. |
| Clipboard | Paste an image with Ctrl+V or Cmd+V while Studio is focused outside a text field. |
| File or sample | Six bundled prints and any png, jpg, webp or bmp file, for testing without hardware. |

The reader parser finds the frame inside a report by matching the known capture layouts (256 square, 304 by 256, 512 square) and strips a header of up to 64 bytes, so a reader that prepends a status word still works. A scan from a reader verifies by itself once the weights are on disk: place a finger, watch the print land, read the verdict.

## Environment

Copy `.env.example` to `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SUPABASE_MODELS_BUCKET=models
NEXT_PUBLIC_MODELS_BUCKET=models
```

## Model files

Upload these four files to the public `models` bucket in Supabase Storage:

| File | Contract |
| --- | --- |
| `light_model_q.onnx` | input `input` `[1, 96, 96, 3]` float32 NHWC, output `probabilities` |
| `heavy_model_q.onnx` | input `input` `[1, 128, 128, 3]` float32 NHWC, output `probabilities` |
| `label_map.json` | index to subject id, object or array form |
| `ppt_metrics_report.json` | optional benchmark report |

The scanner reads the graph's own input dimensions, so a different input resolution still works. Normalisation and softmax are expected inside the graph; a logits-only graph falls back to a local softmax.

Until the weights land in the bucket, `/studio` and the landing scan panel stay fully interactive (reader, file, reveal, CLAHE preview, tensor contract, receipt layout) but show an "awaiting weights" state instead of a verdict. One command closes that gap:

```
SUPABASE_URL=https://<ref>.supabase.co \
SUPABASE_SECRET_KEY=sb_secret_... \
MODELS_DIR=./models \
node scripts/upload-models.mjs
```

The script uploads each file, sanity checks size, then HEADs every public URL to prove the bucket serves them. Reload `/studio` and both engines switch on. The secret key is a local environment value, never committed and never shipped to the browser.

## Performance notes

The scroll story runs the same on a phone as on a laptop, and the way it does that is worth knowing before changing it:

- Progress is written to CSS custom properties on the print's root element. React does not render on a scroll tick. Anything that reads `--sweep`, `--constellation` or `--seal` stays in step for free.
- Both ridge layers are merged into a handful of paths. Individual ridge nodes exist only when a hover has to lift one of them.
- The beat copy cross-fades opacity and transform. It does not blur: a filter on a text block re-rasterises it every frame.
- Ambient rings, orbs and particles mount only above two reported cores, and the header uses a tint rather than a backdrop blur.

## Database

`supabase/schema.sql` is the full, idempotent schema: profiles, enrolled subjects, encrypted subject vault, scan logs, row level security policies, the signup trigger and the storage bucket policies.

## Scripts

```
npm run dev
npm run build
npm run typecheck
```
