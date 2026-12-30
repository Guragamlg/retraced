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
  async rewrites() {
    return {
      beforeFiles: [{ source: "/deck", destination: "/retraced-deck.html" }],
    };
  },
  async headers() {
    return [
      {
        source: "/ort/:version/:path*.wasm",
        headers: [
          // The path carries the runtime version, so these bytes cannot change
          // under the same URL. A bump publishes a new directory next to the
          // old one, which is also what retires a URL a browser remembers as a
          // failed import.
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          { key: "Content-Type", value: "application/wasm" },
        ],
      },
      {
        source: "/ort/:version/:path*.mjs",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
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
