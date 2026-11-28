import { HeroJourney, HeroStatic } from "@/components/landing/hero-journey";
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
      <HeroJourney />
      <HeroStatic />
      <PipelineStrip />
      <BentoArchitecture />
      <QuickScanSection />
      <BenchmarkSection />
      <InstitutionalBand />
      <ConversionBand />
    </>
  );
}
