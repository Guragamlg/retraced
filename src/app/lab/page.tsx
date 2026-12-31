import type { Metadata } from "next";
import { ForensicLab } from "@/components/lab/forensic-lab";

export const metadata: Metadata = { title: "Forensic Lab", description: "Browser-local fingerprint image and ridge inspection tools." };

export default function LabPage() {
  return <ForensicLab />;
}
