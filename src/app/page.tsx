import { HeroStory, HeroProgressNote } from "@/components/landing/hero-story";
import { ThresholdExplorer } from "@/components/landing/threshold-explorer";
import { LocalCpuBenchmark } from "@/components/benchmark/local-cpu-benchmark";
import {
  BentoArchitecture,
  BenchmarkSection,
  ConversionBand,
  InstitutionalBand,
  PipelineStrip,
  QuickScanSection,
} from "@/components/landing/sections";

export default function HomePage() {
  return (
    <>
      <HeroStory />
      <HeroProgressNote />
      <PipelineStrip />
      <BentoArchitecture />
      <QuickScanSection />
      <ThresholdExplorer />
      <div className="mx-auto max-w-7xl px-5 sm:px-8"><LocalCpuBenchmark compact /></div>
      <BenchmarkSection />
      <InstitutionalBand />
      <ConversionBand />
    </>
  );
}
