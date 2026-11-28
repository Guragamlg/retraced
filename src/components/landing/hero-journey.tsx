"use client";

import * as React from "react";
import Link from "next/link";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight, Fingerprint, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { FingerprintVisor } from "@/components/fingerprint-visor";
import { useCopy } from "@/components/theme/language-provider";
import { PLAIN } from "@/lib/copy";
import { Button } from "@/components/ui/button";
import { Magnetic } from "@/components/motion/magnetic";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

function beatFor(progress: number) {
  if (progress < 0.2) return 0;
  if (progress < 0.56) return 1;
  if (progress < 0.79) return 2;
  return 3;
}

const BEATS = [
  {
    id: "capture",
    kicker: "Beat 01, capture",
    accent: "a print arrives",
    title: "A ridge map arrives at 240 by 320.",
    body: "Your camera or a file becomes a single-channel grayscale image inside this tab. No upload, no server queue.",
    meta: ["input", "grayscale", "0 bytes sent"],
  },
  {
    id: "enhance",
    kicker: "Beat 02, optical sweep",
    accent: "worn ridges return",
    title: "CLAHE pulls the worn ridges back up.",
    body: "Eight by eight tiles, clip limit 2.0. Dry and labor-worn prints recover their structure before a single tensor is built.",
    meta: ["CLAHE", "8 x 8 tiles", "clip 2.0"],
  },
  {
    id: "minutiae",
    kicker: "Beat 03, minutiae lock",
    accent: "two readers agree",
    title: "Two models read the same ridges.",
    body: "MobileNetV2 answers in about 8 ms. ResNet50 takes about 34 ms and checks its work. You see both answers and whether they agree.",
    meta: ["MobileNetV2", "ResNet50", "consensus"],
  },
  {
    id: "seal",
    kicker: "Beat 04, verified seal",
    accent: "a receipt is sealed",
    title: "A receipt you can print and keep.",
    body: "Timestamp, verification hash, confidence spread, and the school seal. The image never left your machine.",
    meta: ["verified", "sha-256", "printable"],
  },
] as const;

export function HeroJourney() {
  const reduce = useReducedMotion();
  const { simple } = useCopy();
  const containerRef = React.useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 26,
    restDelta: 0.0008,
  });

  const sweep = useTransform(smooth, [0.16, 0.54], [0, 1], { clamp: true });
  const constellation = useTransform(smooth, [0.56, 0.74], [0, 1], { clamp: true });
  const seal = useTransform(smooth, [0.78, 0.94], [0, 1], { clamp: true });

  // Lane drift: the print slides across composition lanes per beat.
  const printX = useTransform(smooth, [0, 0.28, 0.55, 1], [0, 0, -18, 0]);
  const printScale = useTransform(smooth, [0, 0.5, 1], [1, 0.965, 1.02]);
  const printRotate = useTransform(smooth, [0, 1], [-1.2, 0.6]);

  const [activeBeat, setActiveBeat] = React.useState(() => beatFor(smooth.get()));
  useMotionValueEvent(smooth, "change", (value) => {
    const next = beatFor(value);
    setActiveBeat((current) => (current === next ? current : next));
  });

  const progressLabel = React.useMemo(() => {
    const values = ["00", "25", "55", "80"];
    return values[activeBeat];
  }, [activeBeat]);

  return (
    <section
      ref={containerRef}
      className="relative hidden h-[420vh] lg:block"
      aria-label="Scroll story: how Retraced verifies a fingerprint"
    >
      <div className="sticky top-0 flex h-dvh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-8 px-8">
          {/* Copy lane */}
          <div className="col-span-5 flex flex-col justify-center">
            <div className="mb-6 flex items-center gap-3">
              <Badge tone="scan">
                <ScanLine className="h-3 w-3" />
                edge biometrics lab
              </Badge>
              <span className="font-mono text-[11px] tabular text-ink-faint">
                {progressLabel}%
              </span>
            </div>

            <h1 className="text-[clamp(2.4rem,3.6vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink">
              The fingerprint{" "}
              <span className="calligraphy text-[1.06em] leading-[0.9]">never</span>{" "}
              leaves the browser.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-muted">
              {simple
                ? PLAIN.landing.heroLead
                : "Retraced runs two quantized neural networks on the visitor's own machine. Nine megabytes of weights, one web assembly runtime, zero image upload."}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Magnetic strength={6}>
                <Button asChild size="lg" variant="scan" className="sweep group">
                  <Link href="/studio">
                    Launch live scanner
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              </Magnetic>
              <Magnetic strength={4}>
                <Button asChild size="lg" variant="outline" className="sweep">
                  <Link href="/login">Sign in</Link>
                </Button>
              </Magnetic>
            </div>

            <div className="relative mt-10 h-[168px]">
              {BEATS.map((beat, index) => (
                <motion.div
                  key={beat.id}
                  aria-hidden={index !== activeBeat}
                  className="absolute inset-0"
                  initial={false}
                  animate={{
                    opacity: index === activeBeat ? 1 : 0,
                    y: index === activeBeat ? 0 : 14,
                    filter: index === activeBeat ? "blur(0px)" : "blur(3px)",
                  }}
                  transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <p className="flex items-baseline gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-scan">
                      {beat.kicker}
                    </span>
                    <span className="calligraphy text-[13px] leading-none text-ink-faint">
                      {beat.accent}
                    </span>
                  </p>
                  <h2 className="mt-2 text-[1.06rem] font-medium leading-snug text-ink">
                    {beat.title}
                  </h2>
                  <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-ink-muted">
                    {beat.body}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {beat.meta.map((item) => (
                      <span
                        key={item}
                        className="rounded border border-line px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              {BEATS.map((beat, index) => (
                <span
                  key={beat.id}
                  className={cn(
                    "h-[3px] rounded-full transition-all duration-500",
                    index === activeBeat ? "w-10 bg-scan" : "w-5 bg-line-strong",
                  )}
                />
              ))}
            </div>
          </div>

          {/* Sculpture lane */}
          <motion.div
            className="col-span-7 flex items-center justify-center"
            style={
              reduce
                ? undefined
                : { x: printX, scale: printScale, rotate: printRotate }
            }
          >
            <div className="relative aspect-[512/640] w-full max-w-[560px]">
              <FingerprintVisor
                sweepProgress={sweep}
                constellationProgress={constellation}
                sealProgress={seal}
                className="h-full w-full"
              />
            </div>
          </motion.div>
        </div>

        {/* Progress rail */}
        <div className="absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-3">
          <Fingerprint className="h-3.5 w-3.5 text-ink-faint" />
          <div className="h-[2px] w-40 overflow-hidden rounded-full bg-line">
            <motion.div
              className="h-full origin-left bg-scan"
              style={{ scaleX: reduce ? 1 : smooth }}
            />
          </div>
          <ShieldCheck className="h-3.5 w-3.5 text-ink-faint" />
        </div>
      </div>
    </section>
  );
}

/** Mobile and reduced-motion composition: same story, no pinning. */
export function HeroStatic() {
  const one = useMotionValue(1);
  const zero = useMotionValue(0);
  const { simple } = useCopy();

  return (
    <section className="relative px-5 pb-14 pt-24 sm:px-8 lg:hidden">
      <div className="mx-auto max-w-xl">
        <Badge tone="scan" className="mb-5">
          <Sparkles className="h-3 w-3" />
          edge biometrics lab
        </Badge>
        <h1 className="text-[clamp(2.1rem,8vw,2.9rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-ink">
          The fingerprint{" "}
          <span className="calligraphy text-[1.06em] leading-[0.9]">never</span>{" "}
          leaves the browser.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
          {simple
            ? PLAIN.landing.heroLead
            : "Two quantized networks run on your own device. Nine megabytes of weights, one web assembly runtime, zero image upload."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="scan" className="sweep">
            <Link href="/studio">
              Launch live scanner
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="sweep">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>

        <div className="relative mx-auto mt-8 aspect-[512/640] w-full max-w-sm">
          <FingerprintVisor
            sweepProgress={one}
            constellationProgress={one}
            sealProgress={zero}
            showCallouts={false}
            compact
            className="h-full w-full"
          />
        </div>

        <ol className="mt-6 space-y-4">
          {BEATS.map((beat) => (
            <li key={beat.id} className="border-l border-line pl-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-scan">
                {beat.kicker}
              </p>
              <h2 className="mt-1 text-[15px] font-medium text-ink">{beat.title}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{beat.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
