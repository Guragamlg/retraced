import { HeroStory, HeroProgressNote } from "@/components/landing/hero-story";
import { ExclusionSimulator } from "@/components/landing/exclusion-simulator";
import { InteractivePipelineStrip } from "@/components/landing/pipeline-strip";
import { ThresholdExplorer } from "@/components/landing/threshold-explorer";
import { LocalCpuBenchmark } from "@/components/benchmark/local-cpu-benchmark";
import { OpticalElevationRail } from "@/components/landing/optical-elevation-rail";
import {
  BentoArchitecture,
  BenchmarkSection,
  ConversionBand,
  InstitutionalBand,
  OriginalPipelineStrip,
  QuickScanSection,
} from "@/components/landing/sections";

export default function HomePage() {
  return (
    <div className="homepage-scroll">
      <HeroStory />
      <HeroProgressNote />
      <ExclusionSimulator />
      <OriginalPipelineStrip />
      <InteractivePipelineStrip />
      <BentoArchitecture />
      <QuickScanSection />
      <ThresholdExplorer />
      <div className="mx-auto max-w-7xl px-5 sm:px-8"><LocalCpuBenchmark compact /></div>
      <BenchmarkSection />
      <InstitutionalBand />
      <ConversionBand />
      <OpticalElevationRail />
    </div>
  );
}
