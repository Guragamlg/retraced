import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export const SERVER_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SERVER_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function isServerSupabaseConfigured() {
  return Boolean(SERVER_SUPABASE_URL && SERVER_SUPABASE_ANON_KEY);
}

/**
 * Server client bound to the request cookies. Returns null when the project
 * environment is absent so static generation never fails on a fresh clone.
 */
export async function createSupabaseServerClient() {
  if (!isServerSupabaseConfigured()) return null;
  const cookieStore = await cookies();

  return createServerClient(SERVER_SUPABASE_URL, SERVER_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component render. Middleware refreshes the
          // session, so swallowing here is correct.
        }
      },
    },
  });
}
