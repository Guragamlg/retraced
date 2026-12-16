import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run on every path except Next internals and static assets so the auth
     * cookie stays fresh wherever the visitor lands.
     */
    "/((?!_next/static|_next/image|favicon.ico|ort/|samples/|icons/|.*\\.(?:svg|png|jpg|jpeg|webp|gif|woff2|wasm|json|webmanifest)$).*)",
  ],
};
