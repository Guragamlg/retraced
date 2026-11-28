import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a Retraced lab account with Google, Microsoft, or email.",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create a lab account."
      subtitle="One account per operator. Scans stay private to you through row level security."
    >
      <Suspense fallback={<div className="h-72" />}>
        <AuthForm mode="signup" />
      </Suspense>
    </AuthShell>
  );
}
