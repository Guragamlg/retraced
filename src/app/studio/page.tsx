import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/studio/studio-workspace";

export const metadata: Metadata = {
  title: "Live workbench",
  description:
    "Run on-device fingerprint verification with two quantized models, CLAHE preprocessing and a printable receipt.",
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
