"use client";

import * as React from "react";
import { useCopy } from "@/components/theme/language-provider";

const STOPS = [
  { id: "hero-tour", label: "Story", simple: "Start" },
  { id: "exclusion-tour", label: "Exclusion", simple: "Access" },
  { id: "pipeline-tour", label: "Pipeline", simple: "Steps" },
  { id: "architecture", label: "Architecture", simple: "Build" },
  { id: "try", label: "Try", simple: "Try" },
  { id: "threshold-explorer", label: "Threshold", simple: "Cutoff" },
  { id: "benchmarks", label: "Benchmarks", simple: "Numbers" },
] as const;
export function OpticalElevationRail() {
  const [active, setActive] = React.useState<string>(STOPS[0].id);
  const { simple } = useCopy();
  React.useEffect(() => {
    const nodes = STOPS.map(({ id }) => document.getElementById(id)).filter((node): node is HTMLElement => Boolean(node));
    if (!nodes.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target.id) setActive(visible.target.id);
    }, { rootMargin: "-24% 0px -52% 0px", threshold: [0, 0.12, 0.28, 0.5] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return <nav className="optical-elevation-rail" aria-label="Page section elevation">
    <span className="optical-elevation-line" aria-hidden="true" />
    {STOPS.map((stop, index) => <button key={stop.id} type="button" onClick={() => document.getElementById(stop.id)?.scrollIntoView({ behavior: "smooth", block: "start" })} aria-label={`Go to ${simple ? stop.simple : stop.label}`} aria-current={active === stop.id ? "location" : undefined} className={`optical-elevation-stop ${active === stop.id ? "is-active" : ""}`}><span className="optical-elevation-tick" /><span className="optical-elevation-label">{simple ? stop.simple : stop.label}</span><span className="sr-only">{String(index + 1).padStart(2, "0")}</span></button>)}
  </nav>;
}
