import type { Metadata } from "next";
import { SecurityCenter } from "@/components/security/security-center";

export const metadata: Metadata = { title: "Security", description: "Retraced data journey, local encryption demo, and threat model." };

export default function SecurityPage() { return <SecurityCenter />; }
