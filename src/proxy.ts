import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16 renamed `middleware` to `proxy`. The export must be named `proxy`,
 * the runtime is nodejs and is NOT configurable — adding `export const runtime`
 * to this file throws at build time.
 *
 * This is an optimistic UX check only: it looks for the presence of a session
 * cookie and never validates it, because proxy also runs on prefetches and a
 * database round-trip here would be wasteful. Presence of a cookie proves
 * nothing about who the visitor is or whether they are an admin.
 *
 * The real authorization lives in src/lib/dal.ts and is re-checked inside
 * every admin page, Server Action and route handler.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const hasSessionCookie =
    request.cookies.has("authjs.session-token") ||
    request.cookies.has("__Secure-authjs.session-token");

  if (hasSessionCookie) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // /admin only. NOT /account — that page intentionally renders a
  // "Sign in to subscribe" state for signed-out visitors, and it is where the
  // article paywall sends them via /account?subscribe=<journal>. Redirecting
  // it here would break that flow.
  matcher: ["/admin/:path*"],
};
