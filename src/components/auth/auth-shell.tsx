"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, BadgeCheck, Fingerprint, LockKeyhole, ScanLine, Waves } from "lucide-react";
import { GmsMark } from "@/components/brand/gms-mark";
import { Button } from "@/components/ui/button";
import { getFingerprint } from "@/lib/fingerprint";
import { useCopy } from "@/components/theme/language-provider";

const CLAIMS = [
  {
    icon: LockKeyhole,
    title: "No image leaves the device",
    body: "The tensor is built in the tab. Only the resulting label, confidence and timing are ever written to Postgres.",
  },
  {
    icon: Waves,
    title: "Worn prints still read",
    body: "CLAHE runs before inference, so dry ridges and aged paper recover contrast instead of failing quietly.",
  },
  {
    icon: BadgeCheck,
    title: "Every scan gets a hash",
    body: "The receipt carries a SHA-256 digest of the decision, not of the fingerprint. Nothing reversible is stored.",
  },
];

const SIMPLE_CLAIMS = [
  { title: "Your print stays here", body: "The scan runs in this browser. Only the result is saved to the account." },
  { title: "Worn prints can still work", body: "Image cleanup helps bring out dry or faint ridge lines." },
  { title: "Every check gets a receipt", body: "The receipt records the result, not the fingerprint image." },
];

export function AuthShell({
  title,
  subtitle,
  simpleTitle,
  simpleSubtitle,
  children,
}: {
  title: string;
  subtitle: string;
  simpleTitle?: string;
  simpleSubtitle?: string;
  children: React.ReactNode;
}) {
  const { simple } = useCopy();
  const reduce = useReducedMotion();
  const geometry = React.useMemo(() => getFingerprint(), []);

  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl items-stretch gap-0 px-0 lg:grid-cols-2">
      <div className="flex flex-col justify-center px-5 py-12 sm:px-10 lg:px-14">
        <Link
          href="/"
          className="mb-8 inline-flex w-fit items-center gap-1.5 text-[12.5px] text-ink-faint transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {simple ? "Back to home" : "Back to overview"}
        </Link>
        <div className="flex items-center gap-2.5">
          <GmsMark size={40} />
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
              edge biometrics lab
            </p>
            <p className="text-[13px] text-ink-muted">GEMS Millennium School, Sharjah</p>
          </div>
        </div>
        <h1 className="mt-7 font-display text-[clamp(1.6rem,2.4vw,2.1rem)] font-semibold leading-tight text-ink">
          {simple && simpleTitle ? simpleTitle : title}
        </h1>
        <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-ink-muted">{simple && simpleSubtitle ? simpleSubtitle : subtitle}</p>
        <div className="mt-8 max-w-sm">{children}</div>
        {/* Guest route, stated as a first-class option rather than a fallback:
            scanning needs no account, only saving the ledger does. */}
        <div className="mt-6 max-w-sm border-t border-line pt-5">
          <p className="text-[12.5px] leading-relaxed text-ink-muted">
            {simple ? "Try the scanner without an account. It runs on this device and saves no print." : "No account needed to try it. The scanner runs on this device and keeps nothing."}
          </p>
          <Button asChild variant="subtle" size="sm" className="sweep mt-2.5">
            <Link href="/studio">
              <ScanLine className="h-3.5 w-3.5" />
              {simple ? "Try the scanner" : "Open the scanner"}
            </Link>
          </Button>
        </div>
        <p className="mt-8 max-w-sm font-mono text-[10px] leading-relaxed text-ink-faint">
          {simple ? "If you sign in, the account keeps check results for review. Fingerprint images are not saved." : "By continuing you agree that verification logs are stored against your account for audit. Fingerprint images are never stored, by design."}
        </p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-line lg:block">
        <div
          className="absolute inset-0 opacity-70"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(34rem 30rem at 60% 22%, var(--mesh-a), transparent 66%), radial-gradient(28rem 24rem at 22% 82%, var(--mesh-b), transparent 70%)",
          }}
        />
        <div className="relative flex h-full flex-col justify-center px-12">
          <div className="relative mx-auto aspect-[512/620] w-full max-w-[340px]">
            <svg viewBox="0 0 512 620" className="h-full w-full" aria-hidden="true">
              <g
                fill="none"
                stroke="var(--scan)"
                strokeWidth="1.1"
                strokeLinecap="round"
                opacity="0.5"
              >
                {geometry.ridges.map((ridge, index) => (
                  <motion.path
                    key={index}
                    d={ridge.d}
                    initial={reduce ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{
                      duration: reduce ? 0 : 1.6,
                      delay: reduce ? 0 : Math.min(index * 0.012, 0.9),
                      ease: "easeOut",
                    }}
                    strokeOpacity={0.18 + ridge.ink * 0.42}
                  />
                ))}
              </g>
              {geometry.minutiae.map((minutia, index) => (
                <motion.circle
                  key={index}
                  cx={minutia.x}
                  cy={minutia.y}
                  r={2.6}
                  fill={minutia.kind === "bifurcation" ? "var(--scan)" : "var(--seal)"}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 0.9, scale: 1 }}
                  transition={{ delay: reduce ? 0 : 1.1 + index * 0.08, duration: 0.4 }}
                />
              ))}
            </svg>
          </div>

          <ul className="mt-8 space-y-4">
            {(simple ? CLAIMS.map((claim, index) => ({ ...claim, ...SIMPLE_CLAIMS[index] })) : CLAIMS).map((claim, index) => {
              const Icon = claim.icon;
              return (
                <motion.li
                  key={claim.title}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: reduce ? 0 : 1.3 + index * 0.12, duration: 0.5 }}
                  className="flex gap-3"
                >
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-surface/60 text-scan">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">{claim.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{claim.body}</p>
                  </div>
                </motion.li>
              );
            })}
          </ul>

          <div className="mt-8 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
            <Fingerprint className="h-3.5 w-3.5" />
            {simple ? `${geometry.stats.ridgeCount} ridge lines` : `print ${geometry.stats.ridgeCount} ridges, ${geometry.minutiae.length} minutiae`}
          </div>
        </div>
      </div>
    </div>
  );
}
