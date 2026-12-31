"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Github, Globe2 } from "lucide-react";
import { RetracedEmblem, RetracedWordmark } from "@/components/RetracedLogo";
import { cn } from "@/lib/utils";

const BUILD_SHA = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_GIT_SHA ?? "local-dev").slice(0, 7);

export function SiteFooter() {
  return (
    <footer className="relative mt-24 border-t border-line bg-canvas-deep/40 no-print">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-start gap-3">
              <Link
                href="/"
                className="logo-link mt-0.5 shrink-0 rounded-lg focus-visible:outline-none"
                aria-label="Retraced, back to overview"
              >
                <RetracedEmblem size={38} />
              </Link>
              <div>
                <p className="flex flex-wrap items-center gap-2">
                  <Link href="/" className="logo-link rounded focus-visible:outline-none">
                    <RetracedWordmark size={17} />
                  </Link>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
                    Edge Biometrics Lab
                  </span>
                </p>
                <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-muted">
                  A student engineering project at GEMS Millennium School, Sharjah.
                  Fingerprint verification that runs entirely on the device in front of you.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              <span className="h-1.5 w-1.5 rounded-full bg-scan motion-scan-pulse" />
              edge pipeline online
              <span className="mx-1 h-3 w-px bg-line" />
              est. 2010
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="mono-label mb-3">Surfaces</p>
            <ul className="space-y-2 text-[13px] text-ink-muted">
              <li>
                <Link href="/studio" className="transition-colors hover:text-ink">
                  Scanner
                </Link>
              </li>
              <li>
                <Link href="/lab" className="transition-colors hover:text-ink">
                  Forensic lab
                </Link>
              </li>
              <li>
                <Link href="/security" className="transition-colors hover:text-ink">
                  Security lab
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition-colors hover:text-ink">
                  Audit dashboard
                </Link>
              </li>
              <li>
                <Link href="/deck" className="transition-colors hover:text-ink">
                  Pitch deck
                </Link>
              </li>
              <li>
                <Link href="/#benchmarks" className="transition-colors hover:text-ink">
                  Benchmarks
                </Link>
              </li>
              <li>
                <Link href="/signup" className="transition-colors hover:text-ink">
                  Create an account
                </Link>
              </li>
              <li>
                <Link href="/brief" className="transition-colors hover:text-ink">
                  Judge technical brief
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="mono-label mb-3">Pipeline</p>
            <ul className="space-y-2 font-mono text-[11.5px] text-ink-faint">
              <li className="flex justify-between gap-3">
                <span>preprocessing</span>
                <span className="text-ink-muted">CLAHE, 8 x 8</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>tensor</span>
                <span className="text-ink-muted">NHWC float32</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>runtime</span>
                <span className="text-ink-muted">WASM, 1 thread</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>storage</span>
                <span className="text-ink-muted">no image writes</span>
              </li>
            </ul>
          </div>
        </div>

        <EquityDrawer />

        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 text-[12px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built in Sharjah, United Arab Emirates. Model weights and metrics belong to the
            Edge Biometrics Lab.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted">UN SDG 10 · Access</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">Retraced v3.0 · Build {BUILD_SHA}</span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5" />
              Four-mode accessible theme
            </span>
            <a
              href="https://github.com/Guragamlg/retraced"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
            >
              <Github className="h-3.5 w-3.5" />
              Source
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function EquityDrawer() {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="mt-10 rounded-xl border border-line bg-surface/40">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
          access and equity
        </span>
        <span className="hidden h-px flex-1 bg-line sm:block" />
        <span className="ml-auto text-[12px] text-ink-muted sm:ml-0">
          {open ? "Close archival note" : "Read archival note"}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 text-ink-faint transition-transform", open && "rotate-180")}
        />
      </button>
      <div
        className={cn(
          "grid overflow-hidden transition-[grid-template-rows] duration-300",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0">
          <div className="grid gap-4 border-t border-line px-4 py-4 text-[12.5px] leading-relaxed text-ink-muted sm:grid-cols-3">
            <p>
              <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Zero cost edge
              </span>
              Inference runs on the visitor's CPU. Any reader that plugs in will do, and
              there is no per-scan billing.
            </p>
            <p>
              <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Inclusion by design
              </span>
              CLAHE enhancement is on by default because dry, aged and manual labour
              worn prints otherwise fail at the same threshold as everyone else.
            </p>
            <p>
              <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Equal access, 10.3
              </span>
              Four visual modes, keyboard paths through every surface, and no account
              needed to test the scanner. This note aligns with UN Sustainable
              Development Goal 10, targets 10.2 and 10.3.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
