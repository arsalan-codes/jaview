import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { FILE_PROXY_PREFIX, isPrivateModelKey, isStorableKey } from "@/lib/file-url";
import { verifySessionToken } from "@/lib/session-token";

/**
 * Edge proxy (spec §62): first line of defense for protected areas.
 * Dashboard/admin layouts re-verify the session against the database.
 *
 * The uploads branch runs before Next's public-file/static handling:
 * - committed seed/photos are intentionally public;
 * - ordinary generated media is served from public/uploads;
 * - GLB/glTF URLs are rewritten to the owner/published-state-aware API;
 * - malformed and nested temporary-chunk paths are rejected.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/uploads/")) {
    const key = pathname.slice("/uploads/".length);

    // Curated, committed site assets are intentionally public.
    if (
      key === "seed" ||
      key.startsWith("seed/") ||
      key === "photos" ||
      key.startsWith("photos/")
    ) {
      return NextResponse.next();
    }

    // Reject temporary nested chunks and paths that are not generated upload keys.
    if (!isStorableKey(key)) {
      return new NextResponse(null, { status: 404 });
    }

    if (isPrivateModelKey(key)) {
      // Preserve query params (including the signed file token) while
      // intercepting legacy /uploads/... model URLs before static serving.
      const target = request.nextUrl.clone();
      target.pathname = `${FILE_PROXY_PREFIX}${key}`;
      return NextResponse.rewrite(target);
    }

    return NextResponse.next();
  }

  const token = request.cookies.get("jaview_session")?.value;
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
  matcher: ["/dashboard/:path*", "/admin/:path*", "/uploads/:path*"],
};
