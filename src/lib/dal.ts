import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { auth } from "./auth";
import { isStaffRole } from "./roles";
import type { UserRole } from "./db/schema";

/**
 * Data Access Layer — the single authorization chokepoint.
 *
 * `src/proxy.ts` redirects unauthenticated visitors away from /admin, but it
 * is NOT the security boundary. The Next 16 docs are explicit that Server
 * Functions are POST requests to the route they live in, so a matcher change
 * or moving an action to another file can silently remove proxy coverage.
 *
 * Rule: every admin Server Action and every admin route handler starts with
 * `await requireAdmin()` / `requireAdminApi()` before touching its input.
 */

export type SessionInfo = {
  userId: string;
  email: string | null;
  role: UserRole;
};

/**
 * React.cache dedupes this within a single render pass, so a page, its nested
 * components and any action it calls share one `auth()` lookup.
 */
export const verifySession = cache(async (): Promise<SessionInfo | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    role: session.user.role ?? "user",
  };
});

export async function requireUser(returnTo?: string): Promise<SessionInfo> {
  const session = await verifySession();
  if (!session) {
    redirect(
      returnTo
        ? `/sign-in?next=${encodeURIComponent(returnTo)}`
        : "/sign-in",
    );
  }
  return session;
}

/**
 * Admin pages and Server Actions.
 *
 * Non-admins get a 404 rather than a 403: `forbidden()` is still experimental
 * in Next 16.2.6 and needs `experimental.authInterrupts`, and 404 leaks less
 * about what exists at /admin.
 */
export async function requireAdmin(): Promise<SessionInfo> {
  const session = await verifySession();
  if (!session) redirect("/sign-in?next=%2Fadmin");
  if (session.role !== "admin") notFound();
  return session;
}

export async function isAdmin(): Promise<boolean> {
  const session = await verifySession();
  return session?.role === "admin";
}

/** Editorial staff: editor or admin. Reads everything, edits nothing. */
export async function isStaff(): Promise<boolean> {
  const session = await verifySession();
  return isStaffRole(session?.role);
}

/**
 * For pages that editorial staff may see but readers may not. Note this is a
 * *read* gate — anything that writes must use requireAdmin().
 */
export async function requireStaff(): Promise<SessionInfo> {
  const session = await verifySession();
  if (!session) redirect("/sign-in");
  if (!isStaffRole(session.role)) notFound();
  return session;
}

/**
 * Route-handler variant. Returns a Response to send instead of throwing a
 * navigation, because redirect()/notFound() are the wrong shape for an API.
 */
export async function requireAdminApi(): Promise<
  { session: SessionInfo; response: null } | { session: null; response: Response }
> {
  const session = await verifySession();
  if (!session) {
    return {
      session: null,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (session.role !== "admin") {
    return {
      session: null,
      response: Response.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { session, response: null };
}
