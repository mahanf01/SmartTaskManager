// Läuft vor jeder Seite (nicht vor /api und statischen Dateien).
// 1. Erneuert abgelaufene Zugriffstoken und schreibt sie in die Cookies.
// 2. Leitet nicht angemeldete Nutzer von geschützten Seiten zum Login um.
// Die eigentliche Prüfung machen die Route Handlers selbst (401), das hier ist nur Komfort.
// API-Aufrufe sind ausgenommen: Die Route Handlers erneuern das Token selbst, so wird
// der Auth-Server pro Aufruf nur einmal gefragt (NF2).

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions } from "@/modules/auth/cookies";
import { supabaseConfig } from "@/lib/env";

const PROTECTED_PAGES = ["/tasks", "/account"];
const AUTH_PAGES = ["/login", "/register"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = supabaseConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Muss vor jeder weiteren Logik laufen, damit ein erneuertes Token gesetzt wird.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  if (!user && matches(pathname, PROTECTED_PAGES)) {
    return redirectKeepingCookies(request, response, "/login");
  }
  if (user && (pathname === "/" || matches(pathname, AUTH_PAGES))) {
    return redirectKeepingCookies(request, response, "/tasks");
  }
  if (!user && pathname === "/") {
    return redirectKeepingCookies(request, response, "/login");
  }
  return response;
}

/** Weiterleitung, die erneuerte Session-Cookies nicht verliert. */
function redirectKeepingCookies(request: NextRequest, from: NextResponse, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
};
