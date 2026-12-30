import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Retraced to open the audit ledger and subject directory.",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in to the lab."
      subtitle="An account turns on the audit ledger, the subject directory, and receipt exports."
      simpleTitle="Sign in to Retraced."
      simpleSubtitle="Sign in to save results, see subjects and download receipts."
    >
      <AuthForm mode="signin" />
    </AuthShell>
  );
}
