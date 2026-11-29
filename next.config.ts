import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl.replace(/^https?:\/\//, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  // ONNX Runtime Web ships WASM binaries and worker entry points. Keeping it
  // external to the server bundle means nothing tries to load it during SSR.
  serverExternalPackages: ["onnxruntime-web"],
  async headers() {
    return [
      {
        source: "/ort/:path*.wasm",
        headers: [
          // Not content hashed: these names change meaning whenever
          // onnxruntime-web is bumped, so they revalidate instead of caching
          // forever. A stale glue module against a new binary is exactly the
          // mismatch this configuration exists to prevent.
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
          { key: "Content-Type", value: "application/wasm" },
        ],
      },
      {
        source: "/ort/:path*.mjs",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
          { key: "Content-Type", value: "text/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/samples/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
};

export default nextConfig;
