"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/misc";
import { GoogleMark, MicrosoftMark } from "@/components/auth/provider-marks";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useCopy } from "@/components/theme/language-provider";

type Mode = "signin" | "signup";

const PROVIDER_NOTICE =
  "OAuth provider awaiting client ID in Supabase Auth settings. Email sign-in and the scanner are ready to use right now.";

function passwordStrength(value: string) {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 5);
}

const STRENGTH_LABEL = ["too short", "weak", "fair", "good", "strong", "excellent"];

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { simple } = useCopy();
  const { toast } = useToast();
  const configured = isSupabaseConfigured();

  // next/callback values are read from the live URL after mount. Reading them
  // through useSearchParams would opt the whole form into client-only rendering
  // and leave the sign-in panel blank for the first paint.
  const [query, setQuery] = React.useState<{ next: string; error: string | null }>({
    next: "/dashboard",
    error: null,
  });

  React.useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const requested = search.get("next");
    setQuery({
      next: requested && requested.startsWith("/") ? requested : "/dashboard",
      error: search.get("error"),
    });
  }, []);

  const nextPath = query.next;
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [pending, setPending] = React.useState<"email" | "google" | "azure" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const strength = passwordStrength(password);
  const strengthLabels = simple ? ["too short", "weak", "okay", "good", "strong", "great"] : STRENGTH_LABEL;

  // A failed callback lands on /login?error=... Set it after mount so the
  // prerendered page stays static, and translate provider failures into the
  // same plain notice used for a disabled provider.
  React.useEffect(() => {
    const callbackError = query.error;
    if (!callbackError) return;
    if (callbackError === "not_configured") {
      setError("Supabase environment variables are missing for this deployment.");
      return;
    }
    setNotice(PROVIDER_NOTICE);
  }, [query.error]);

  // The callback origin is always the origin the visitor is actually on, so a
  // preview deployment, a branch alias and the production domain all come back
  // to the host that started the flow. The redirect itself is resolved after
  // mount, because window is not available while this page prerenders.
  function redirectTo() {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
  }

  async function startOAuth(provider: "google" | "azure") {
    if (!configured) {
      setError("Supabase environment variables are missing for this deployment.");
      return;
    }
    setError(null);
    setPending(provider);
    const supabase = getSupabaseBrowserClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectTo(),
        ...(provider === "azure" ? { scopes: "email profile openid" } : {}),
      },
    });
    if (oauthError) {
      setPending(null);
      const message = oauthError.message.toLowerCase();
      const disabled =
        message.includes("not enabled") ||
        message.includes("unsupported provider") ||
        message.includes("missing oauth secret") ||
        message.includes("provider is not enabled") ||
        message.includes("validation_failed");
      if (disabled) {
        // The provider exists in code but has no client credentials on the
        // project yet. Say that plainly, and never print the raw provider text.
        setNotice(PROVIDER_NOTICE);
        setError(null);
      } else {
        setError(
          "That sign-in attempt did not complete. Email sign-in and the scanner both work right now.",
        );
      }
      return;
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!configured) {
      setError("Supabase environment variables are missing for this deployment.");
      return;
    }
    setError(null);
    setNotice(null);
    setPending("email");
    const supabase = getSupabaseBrowserClient();

    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName || email.split("@")[0] },
            emailRedirectTo: redirectTo(),
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          toast({ title: "Account created", description: "Welcome to the lab.", tone: "success" });
          router.push(nextPath);
          router.refresh();
        } else {
          setNotice(
            "Account created. Check your inbox for the confirmation link, then sign in here.",
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        toast({ title: "Signed in", description: "Audit logging is now on.", tone: "success" });
        router.push(nextPath);
        router.refresh();
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Authentication failed.";
      setError(
        message.includes("Invalid login credentials")
          ? "That email and password do not match an account."
          : message,
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="w-full">
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => startOAuth("google")}
          disabled={pending !== null}
          className="sweep group flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-hover disabled:opacity-60"
        >
          {pending === "google" ? <Spinner /> : <GoogleMark className="h-4 w-4" />}
          {simple ? "Sign in with Google" : "Continue with Google"}
        </button>
        <button
          type="button"
          onClick={() => startOAuth("azure")}
          disabled={pending !== null}
          className="sweep group flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-hover disabled:opacity-60"
        >
          {pending === "azure" ? <Spinner /> : <MicrosoftMark className="h-4 w-4" />}
          {simple ? "Sign in with Microsoft" : "Continue with Microsoft"}
        </button>
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
          or use email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === "signup" ? (
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              {simple ? "your name" : "full name"}
            </span>
            <Input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Amina Rahman"
              autoComplete="name"
            />
          </label>
        ) : null}

        <label className="block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            {simple ? "email address" : "email"}
          </span>
          <Input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@school.ae"
            autoComplete={mode === "signup" ? "email" : "username"}
          />
        </label>

        <label className="block">
          <span className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            password
            {mode === "signup" ? (
              <span className={cn(
                "normal-case tracking-normal",
                strength >= 4 ? "text-good" : strength >= 3 ? "text-scan" : "text-ink-faint",
              )}>
                {strengthLabels[strength]}
              </span>
            ) : null}
          </span>
          <span className="relative block">
            <Input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "signup" ? simple ? "6 or more characters" : "At least six characters" : ""}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded text-ink-faint transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
          {mode === "signup" ? (
            <span className="mt-1.5 flex gap-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    index < strength
                      ? strength >= 4
                        ? "bg-good"
                        : strength >= 3
                          ? "bg-scan"
                          : "bg-warn"
                      : "bg-line",
                  )}
                />
              ))}
            </span>
          ) : null}
        </label>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-crit/40 bg-crit/10 p-2.5 text-[12.5px] leading-relaxed text-crit">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {simple ? "Please check your details and try again." : error}
          </p>
        ) : null}

        {notice ? (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-scan/40 bg-scan/10 p-2.5 text-[12.5px] leading-relaxed text-scan">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {simple ? "Please check your inbox or try another sign-in method." : notice}
          </p>
        ) : null}

        <Button type="submit" className="sweep h-11 w-full" disabled={pending !== null}>
          {pending === "email" ? <Spinner /> : <ShieldCheck className="h-4 w-4" />}
          {mode === "signup" ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-5 text-center text-[12.5px] text-ink-muted">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-scan underline-offset-4 hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            No account yet?{" "}
            <Link href="/signup" className="text-scan underline-offset-4 hover:underline">
              Create one
            </Link>
          </>
        )}
      </p>

      {!configured ? (
        <p className="mt-4 rounded-lg border border-warn/40 bg-warn/10 p-2.5 font-mono text-[10.5px] leading-relaxed text-warn">
          NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are not set for this
          deployment. Scanning still works; accounts do not.
        </p>
      ) : null}
    </div>
  );
}
