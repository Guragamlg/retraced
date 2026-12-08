import type { Metadata } from "next";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Private vault",
  description:
    "Enrol subjects into an AES-256-GCM vault that lives in your browser, then identify them from a print marked with ink or partly hidden.",
};

export default function VaultPage() {
  return <VaultWorkspace />;
}
