import { HeroStory, HeroProgressNote } from "@/components/landing/hero-story";
import { ThresholdExplorer } from "@/components/landing/threshold-explorer";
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
      <BenchmarkSection />
      <InstitutionalBand />
      <ConversionBand />
    </>
  );
}
