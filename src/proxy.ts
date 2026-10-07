import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { verifySessionToken } from "@/lib/session-token";

/**
 * Edge proxy (spec §62): first line of defense for
 * protected areas. Performs a stateless JWT check only —
 * the dashboard/admin layouts re-verify against the DB
 * (session revoked / user disabled still redirected).
 *
 * The auth pages (/login, /register, /forgot-password) are deliberately
 * NOT redirected here. A stateless JWT survives session revocation
 * (password change/reset revoke DB rows but the cookie stays valid for
 * its full TTL), so redirecting them from the JWT would make
 * `/dashboard` → 307 `/login` → 307 `/dashboard` loop forever for a
 * user whose session no longer exists. Those pages do their own
 * authoritative `getSessionUser()` check and render the form when the
 * session is gone, which is what actually terminates the loop.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("amlakplus_session")?.value;

  const session = token ? await verifySessionToken(token) : null;

  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
