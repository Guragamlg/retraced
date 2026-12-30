"use client";

import * as React from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ProfileRow } from "@/lib/supabase/types";

type AuthContextValue = {
  ready: boolean;
  user: User | null;
  session: Session | null;
  profile: ProfileRow | null;
  configured: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [ready, setReady] = React.useState(!configured);
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<ProfileRow | null>(null);

  const loadProfile = React.useCallback(async (userId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) {
        setProfile(null);
        return;
      }
      setProfile((data as ProfileRow | null) ?? null);
    } catch {
      setProfile(null);
    }
  }, []);

  React.useEffect(() => {
    if (!configured) return;
    const supabase = getSupabaseBrowserClient();
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        setReady(true);
        if (data.session?.user) void loadProfile(data.session.user.id);
      })
      .catch(() => {
        if (active) setReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, loadProfile]);

  const refreshProfile = React.useCallback(async () => {
    if (session?.user.id) await loadProfile(session.user.id);
  }, [loadProfile, session?.user.id]);

  const signOut = React.useCallback(async () => {
    if (!configured) return;
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }, [configured]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      ready,
      user: session?.user ?? null,
      session,
      profile,
      configured,
      signOut,
      refreshProfile,
    }),
    [ready, session, profile, configured, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

/** Best display name available for the signed-in account. */
export function displayNameFor(user: User | null, profile: ProfileRow | null) {
  if (profile?.full_name) return profile.full_name;
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = (meta.full_name ?? meta.name) as string | undefined;
  if (metaName) return metaName;
  if (user?.email) return user.email.split("@")[0];
  return "Lab member";
}

export function avatarUrlFor(user: User | null, profile: ProfileRow | null) {
  if (profile?.avatar_url) return profile.avatar_url;
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const metaAvatar = (meta.avatar_url ?? meta.picture) as string | undefined;
  return metaAvatar ?? null;
}

export function providerLabelFor(user: User | null) {
  const provider = (user?.app_metadata?.provider as string | undefined) ?? "email";
  if (provider === "google") return "Google";
  if (provider === "azure") return "Microsoft";
  return "Email";
}
