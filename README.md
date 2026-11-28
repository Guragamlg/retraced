# Retraced

Browser-side fingerprint verification for the Edge Biometrics Lab at GEMS Millennium School, Sharjah.

Two quantized ONNX models run on the visitor's own CPU through ONNX Runtime Web. The image is decoded, equalised with CLAHE and turned into a tensor inside the tab. Only a decision, a confidence value and a timing ever reach the database.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS v4
- Supabase: auth (Google, Microsoft, email), Postgres with row level security, public `models` storage bucket
- ONNX Runtime Web (single threaded SIMD WebAssembly)
- Framer Motion for the scroll choreography, procedural SVG for the fingerprint geometry
- Deployed on Vercel

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Scroll story, architecture, embedded scanner, benchmarks |
| `/studio` | Full workbench: capture, CLAHE compare, dual engine inference, printable receipt |
| `/dashboard` | Authenticated ledger, subject directory, exports, benchmarks |
| `/login`, `/signup` | OAuth and email authentication |
| `/auth/callback` | Supabase code exchange |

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

The workbench reads the graph's own input dimensions, so a different input resolution still works. Normalisation and softmax are expected inside the graph; a logits-only graph falls back to a local softmax.

Until the weights land in the bucket, `/studio` and the landing scan panel stay fully interactive (capture, CLAHE preview, tensor contract, receipt layout) but show an "awaiting weights" state instead of a verdict. One command closes that gap:

```
SUPABASE_URL=https://<ref>.supabase.co \
SUPABASE_SECRET_KEY=sb_secret_... \
MODELS_DIR=./models \
node scripts/upload-models.mjs
```

The script uploads each file, sanity checks size, then HEADs every public URL to prove the bucket serves them. Reload `/studio` and both engines switch on. The secret key is a local environment value, never committed and never shipped to the browser.

## Database

`supabase/schema.sql` is the full, idempotent schema: three tables, row level security policies, the signup trigger and the storage bucket with its policies.

## Scripts

```
npm run dev
npm run build
npm run typecheck
```
