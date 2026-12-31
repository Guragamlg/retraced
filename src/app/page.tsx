import { InteractiveHero } from "@/components/landing/interactive-hero";
import { ExclusionSimulator } from "@/components/landing/exclusion-simulator";
import { PipelineStrip } from "@/components/landing/pipeline-strip";
import { ThresholdExplorer } from "@/components/landing/threshold-explorer";
import { LocalCpuBenchmark } from "@/components/benchmark/local-cpu-benchmark";
import {
  BentoArchitecture,
  BenchmarkSection,
  ConversionBand,
  InstitutionalBand,
  QuickScanSection,
} from "@/components/landing/sections";

export default function HomePage() {
  return (
    <>
      <InteractiveHero />
      <ExclusionSimulator />
      <PipelineStrip />
      <div className="mx-auto max-w-7xl px-5 sm:px-8"><LocalCpuBenchmark compact /></div>
      <ThresholdExplorer />
      <BentoArchitecture />
      <QuickScanSection />
      <BenchmarkSection />
      <InstitutionalBand />
      <ConversionBand />
    </>
  );
}
