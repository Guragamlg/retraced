"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, Fingerprint, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { FingerprintVisor } from "@/components/fingerprint-visor";
import { InteractiveOpticalPrint } from "@/components/landing/optical-print-inset";
import { RealisticOpticalHand } from "@/components/studio/realistic-optical-hand";
import { GuidedTour } from "@/components/landing/guided-tour";
import { useCopy } from "@/components/theme/language-provider";
import { PLAIN } from "@/lib/copy";
import { Button } from "@/components/ui/button";
import { Magnetic } from "@/components/motion/magnetic";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const BEATS = [
  {
    id: "capture",
    kicker: "Beat 01, capture",
    accent: "a print arrives",
    title: "A ridge map arrives from the reader.",
    body: "The reader streams one frame per press. The print draws itself onto the hand, and the image never leaves this tab.",
    meta: ["reader", "grayscale", "0 bytes sent"],
  },
  {
    id: "enhance",
    kicker: "Beat 02, optical sweep",
    accent: "worn ridges return",
    title: "CLAHE pulls the worn ridges back up.",
    body: "Eight by eight tiles, clip limit 2.0. Dry and worn prints recover their structure before a single tensor is built.",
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

/** Progress stops, as fractions of the scrolled story. Index is the beat. */
const STOPS = [0, 0.3, 0.58, 0.82] as const;

/**
 * One story, two layouts.
 *
 * The narrative only advances at the four stops, so on a phone the page does
 * not need a four hundred viewport pin: the copy, the print and the rail share
 * a screen and swap on the same beats. Desktop keeps the pin and the extra
 * horizontal drift. Both run the identical visor, so nothing is simplified
 * away on a small screen.
 */
export function HeroStory() {
  const reduce = useReducedMotion();
  const { simple } = useCopy();
  const [finePointer, setFinePointer] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFinePointer(query.matches);
    update(); query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [tourOpen, setTourOpen] = React.useState(false);

  React.useEffect(() => {
    const openTour = () => setTourOpen(true);
    window.addEventListener("retraced:start-tour", openTour);
    try {
      if (window.sessionStorage.getItem("retraced-tour-pending") === "1") {
        window.sessionStorage.removeItem("retraced-tour-pending");
        setTourOpen(true);
      }
    } catch { /* The hero button stays available when storage is disabled. */ }
    return () => window.removeEventListener("retraced:start-tour", openTour);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 28,
    restDelta: 0.001,
  });

  const sweep = useTransform(smooth, [0.12, 0.5], [0, 1], { clamp: true });
  const constellation = useTransform(smooth, [0.55, 0.72], [0, 1], { clamp: true });
  const seal = useTransform(smooth, [0.76, 0.9], [0, 1], { clamp: true });

  // Lane drift, desktop only: the print slides across composition lanes.
  const printX = useTransform(smooth, [0, 0.28, 0.55, 1], [0, 0, -18, 0]);
  const printScale = useTransform(smooth, [0, 0.5, 1], [1, 0.97, 1.02]);
  const printRotate = useTransform(smooth, [0, 1], [-1.2, 0.6]);

  // The beat index updates four times, not on every frame.
  const [activeBeat, setActiveBeat] = React.useState(0);
  React.useEffect(() => {
    const stops = STOPS.map((stop) => Math.round(stop * 1000));
    const unsubscribe = smooth.on("change", (value) => {
      const at = Math.round(value * 1000);
      let next = 0;
      for (let index = 0; index < stops.length; index += 1) {
        if (at >= stops[index]) next = index;
      }
      setActiveBeat((current) => (current === next ? current : next));
    });
    return unsubscribe;
  }, [smooth]);

  const trimmed = simple;

  return (
    <>
    <section
      id="hero-tour"
      ref={containerRef}
      className="relative h-[260vh] sm:h-[300vh] lg:h-[400vh]"
      aria-label="Scroll story: how Retraced verifies a fingerprint"
    >
      <div className="sticky top-16 flex h-[calc(100dvh-4rem)] items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-3 px-5 sm:gap-5 sm:px-8 lg:grid-cols-12 lg:gap-8">
          {/* Sculpture lane. On a phone it sits first and stays modest, so the
              copy below it is never pushed off screen. */}
          <motion.div
            className="order-first flex items-center justify-center lg:order-last lg:col-span-7"
            style={reduce || !finePointer ? undefined : { x: printX, scale: printScale, rotate: printRotate }}
          >
            <div className="relative aspect-[512/640] w-full max-w-[152px] min-[380px]:max-w-[184px] sm:max-w-[320px] lg:max-w-[560px]">
              <FingerprintVisor
                sweepProgress={sweep}
                constellationProgress={constellation}
                sealProgress={seal}
                showCallouts={!trimmed}
                compact
                className="h-full w-full"
              />
              <div className="pointer-events-none absolute left-[-1%] top-[3%] z-10 h-[clamp(100px,24vw,210px)] w-[clamp(68px,12vw,112px)] opacity-80" aria-hidden="true"><RealisticOpticalHand phase="empty" className="h-full w-full" /></div>
              <div className="absolute bottom-[7%] right-[-5%] z-20 w-[clamp(116px,21vw,190px)] sm:bottom-[6%] sm:right-[-2%]">
                <InteractiveOpticalPrint />
              </div>
            </div>
          </motion.div>

          {/* Copy lane */}
          <div className="flex flex-col justify-center lg:col-span-5">
            <div className="mb-2 flex items-center gap-2.5 lg:mb-6">
              <Badge tone="scan">
                <ScanLine className="h-3 w-3" />
                edge biometrics lab
              </Badge>
              <span className="font-mono text-[10px] tabular text-ink-faint">
                {["00", "30", "58", "82"][activeBeat]}%
              </span>
            </div>

            <h1 className="text-[clamp(1.75rem,6.4vw,3.4rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-ink lg:text-[clamp(2.4rem,3.6vw,3.6rem)]">
              The fingerprint{" "}
              <span className="calligraphy text-[1.06em] leading-[0.9]">never</span> leaves the
              browser.
            </h1>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-muted sm:text-[14px] lg:mt-5 lg:text-[15px]">
              {simple
                ? PLAIN.landing.heroLead
                : "Retraced runs two quantized neural networks on the visitor's own machine. Nine megabytes of weights, one web assembly runtime, zero image upload."}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4 lg:mt-7 lg:gap-3">
              <Magnetic strength={6}>
                <Button asChild size="lg" variant="scan" className="sweep group h-10 px-5 text-[14px] sm:h-12 sm:px-6 sm:text-[15px]">
                  <Link href="/studio?mode=live-test">
                    Launch Live Judge Test
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              </Magnetic>
              <Magnetic strength={4}>
                <Button asChild size="lg" variant="outline" className="sweep h-10 px-5 text-[14px] sm:h-12 sm:px-6 sm:text-[15px]">
                  <Link href="/login">Sign in</Link>
                </Button>
              </Magnetic>
              <button type="button" onClick={() => setTourOpen(true)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint transition-colors hover:text-scan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"><Sparkles className="h-3.5 w-3.5" />Take 60s Tour</button>
            </div>

            {/* The beats. Cross-fading opacity only: a blur here would filter a
                full text block on every frame, which is what made phones crawl. */}
            <div className="relative mt-4 h-[112px] sm:mt-5 sm:h-[124px] lg:mt-10 lg:h-[168px]">
              {BEATS.map((beat, index) => (
                <div
                  key={beat.id}
                  aria-hidden={index !== activeBeat}
                  className={cn(
                    "beat-panel absolute inset-0 transition-[opacity,transform] duration-500 ease-out",
                    index === activeBeat
                      ? "pointer-events-auto opacity-100"
                      : "pointer-events-none translate-y-2 opacity-0",
                  )}
                >
                  <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-scan">
                      {beat.kicker}
                    </span>
                    <span className="calligraphy text-[12px] leading-none text-ink-faint">
                      {beat.accent}
                    </span>
                  </p>
                  <h2 className="mt-1.5 text-[14.5px] font-medium leading-snug text-ink lg:text-[1.06rem]">
                    {beat.title}
                  </h2>
                  <p className="mt-1 line-clamp-3 max-w-sm text-[12px] leading-relaxed text-ink-muted sm:text-[12.5px] lg:mt-1.5 lg:line-clamp-none lg:text-[13.5px]">
                    {beat.body}
                  </p>
                  <div className="mt-2 hidden flex-wrap gap-1.5 sm:flex">
                    {beat.meta.map((item) => (
                      <span
                        key={item}
                        className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              {BEATS.map((beat, index) => (
                <span
                  key={beat.id}
                  className={cn(
                    "h-[3px] rounded-full transition-all duration-500",
                    index === activeBeat ? "w-10 bg-scan" : "w-4 bg-line-strong",
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Progress rail */}
        <div className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-3 sm:flex">
          <Fingerprint className="h-3.5 w-3.5 text-ink-faint" />
          <div className="h-[2px] w-40 overflow-hidden rounded-full bg-line">
            <motion.div className="h-full origin-left bg-scan" style={{ scaleX: reduce ? 1 : smooth }} />
          </div>
          <ShieldCheck className="h-3.5 w-3.5 text-ink-faint" />
        </div>
      </div>
    </section>
    <GuidedTour open={tourOpen} onOpenChange={setTourOpen} />
    </>
  );
}

/**
 * The section directly under the story. It keeps the mobile page from ending on
 * a pinned frame and repeats the claim in one plain sentence.
 */
export function HeroProgressNote() {
  return (
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-5 pb-2 text-center font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint sm:px-8">
      <span>static on the device</span>
      <span className="hidden h-3 w-px bg-line sm:block" />
      <span>9.33 MB of weights</span>
      <span className="hidden h-3 w-px bg-line sm:block" />
      <span>reader, file, or sample</span>
    </div>
  );
}
