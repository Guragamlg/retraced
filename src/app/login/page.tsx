import type { Metadata } from "next";
import { Suspense } from "react";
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
    >
      <Suspense fallback={<div className="h-72" />}>
        <AuthForm mode="signin" />
      </Suspense>
    </AuthShell>
  );
}
