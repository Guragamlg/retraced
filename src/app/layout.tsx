import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { LanguageProvider } from "@/components/theme/language-provider";
import { AmbientField } from "@/components/ambient-field";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ToastProvider } from "@/components/ui/toast";
import { ServiceWorkerRegistrar } from "@/components/service-worker-registrar";
import { RouteMotion } from "@/components/motion/route-motion";
import { MaterialGrain } from "@/components/material-grain";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Retraced | Edge Biometrics Lab, GEMS Millennium School",
    template: "%s | Retraced",
  },
  description:
    "Fingerprint verification that runs inside the browser. Quantized MobileNetV2 and ResNet50, client-side CLAHE, zero image upload. Built by the Edge Biometrics Lab at GEMS Millennium School, Sharjah.",
  applicationName: "Retraced",
  keywords: [
    "fingerprint verification",
    "on-device biometrics",
    "CLAHE",
    "ONNX Runtime Web",
    "biometrics lab Sharjah",
    "GEMS Millennium School",
  ],
  authors: [{ name: "Edge Biometrics Lab, GEMS Millennium School, Sharjah" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png" }],
  },
  openGraph: {
    title: "Retraced | Edge Biometrics Lab",
    description:
      "Two quantized fingerprint models, one browser tab. No server sees the ridge.",
    type: "website",
    siteName: "Retraced",
  },
  twitter: {
    card: "summary_large_image",
    title: "Retraced | Edge Biometrics Lab",
    description: "Browser-side fingerprint verification with a 9.33 MB model.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080c14" },
    { media: "(prefers-color-scheme: light)", color: "#f6f5f0" },
  ],
  colorScheme: "dark light",
};

const themeBootstrap = `(function(){try{var t=localStorage.getItem("retraced-theme");var a=["dark","light","high-contrast","low-contrast"];if(!t||a.indexOf(t)===-1){t="dark";}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=(t==="light"?"light":"dark");var l=localStorage.getItem("retraced-language");if(l!=="simple"&&l!=="standard"){l="standard";}document.documentElement.dataset.language=l;}catch(e){document.documentElement.dataset.theme="dark";document.documentElement.dataset.language="standard";}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-language="standard" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
            <ToastProvider>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
              >
                Skip to content
              </a>
              <ServiceWorkerRegistrar />
              <MaterialGrain />
              <AmbientField />
              <div className="relative z-10 flex min-h-dvh flex-col">
                <SiteHeader />
                <main id="main" className="flex-1">
                  <RouteMotion>{children}</RouteMotion>
                </main>
                <SiteFooter />
              </div>
              </ToastProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
