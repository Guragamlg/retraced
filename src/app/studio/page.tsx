import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/studio/studio-workspace";

export const metadata: Metadata = {
  title: "Scanner",
  description:
    "Read one fingerprint from a plugged-in USB or optical reader, watch the print land on the hand, then verify on this device.",
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  return <StudioWorkspace initialLiveTestMode={params.mode === "live-test"} />;
}
