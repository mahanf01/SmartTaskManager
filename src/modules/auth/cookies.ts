import type { CookieOptions } from "@supabase/ssr";

/**
 * Cookie-Einstellungen. Standardmäßig wären die Cookies für JavaScript lesbar,
 * weil ein Browser-Client sie bräuchte. Den gibt es bei uns nicht (api.md, Grundsätze).
 * `secure` nur in Produktion, damit das Login lokal über http://localhost funktioniert.
 */
export const authCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
