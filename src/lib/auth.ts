import "server-only";
import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Resend from "next-auth/providers/resend";
import { and, eq, ne } from "drizzle-orm";
import { allowAttempt } from "./auth-attempts";
import { db } from "./db/client";
import { authLinkEmail } from "./email/auth-link";
import * as schema from "./db/schema";
import type { UserRole } from "./db/schema";

const RESEND_FROM = process.env.RESEND_FROM ?? "noreply@revivalpress.co.uk";

/**
 * Bootstrap allow-list. Magic-link sign-in auto-creates users with
 * role "user", so without this there would be no way to get the first
 * admin. Listed addresses are promoted on every sign-in (idempotent).
 * The `role` column stays the source of truth; this only seeds it.
 */
function emailList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const ADMIN_EMAILS = emailList(process.env.ADMIN_EMAILS);

/**
 * Editorial staff allow-list. Unlike ADMIN_EMAILS this isn't strictly needed
 * — an admin can promote people at /admin/users — but a journal onboarding
 * dozens of editors at once wants a bulk route.
 *
 * Only ever promotes. Someone already an admin is left alone, so listing an
 * address in both does not demote them.
 */
const EDITOR_EMAILS = emailList(process.env.EDITOR_EMAILS);

/** Applied on every sign-in, by link or by password. Only ever promotes. */
export async function promoteFromAllowList(userId: string, address: string) {
  const email = address.toLowerCase();
  if (ADMIN_EMAILS.includes(email)) {
    await db
      .update(schema.users)
      .set({ role: "admin" })
      .where(and(eq(schema.users.id, userId), ne(schema.users.role, "admin")));
  } else if (EDITOR_EMAILS.includes(email)) {
    // Only lifts a plain reader; never demotes an existing admin.
    await db
      .update(schema.users)
      .set({ role: "editor" })
      .where(and(eq(schema.users.id, userId), eq(schema.users.role, "user")));
  }
}

/**
 * Pinned rather than left to Auth.js, because password sign-in sets the same
 * cookie itself (src/lib/actions/auth.ts) and the two must agree exactly.
 * src/proxy.ts checks for these names.
 */
const SECURE_COOKIES = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production" ? "https://" : "http://")
).startsWith("https://");

export const SESSION_COOKIE = {
  name: `${SECURE_COOKIES ? "__Secure-" : ""}authjs.session-token`,
  maxAgeSeconds: 30 * 24 * 60 * 60,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: SECURE_COOKIES,
  },
};

export const { auth, handlers, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  }),
  session: { strategy: "database", maxAge: SESSION_COOKIE.maxAgeSeconds },
  pages: {
    signIn: "/sign-in",
    verifyRequest: "/verify-request",
    error: "/sign-in",
  },
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: RESEND_FROM,
      async sendVerificationRequest({ identifier, provider, url }) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: provider.from,
            to: identifier,
            ...authLinkEmail(url),
          }),
        });
        if (!res.ok) {
          throw new Error(`Resend error ${res.status}: ${await res.text()}`);
        }
      },
    }),
  ],
  trustHost: true,
  useSecureCookies: SECURE_COOKIES,
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE.name,
      options: SESSION_COOKIE.options,
    },
  },
  events: {
    // An event, not the signIn callback: the callback runs BEFORE a new user is
    // inserted, so on a first sign-in there would be no row to promote.
    async signIn({ user }) {
      if (user.id && user.email) await promoteFromAllowList(user.id, user.email);
    },
  },
  callbacks: {
    // Limits emailed links here, not in our Server Action, because Auth.js's
    // own /api/auth/signin endpoint can also be called directly.
    async signIn({ user, email }) {
      if (!email?.verificationRequest || !user.email) return true;
      return (await allowAttempt("link", user.email.toLowerCase()))
        ? true
        : "/sign-in?error=TooManyLinks";
    },
    // Built field by field. The adapter hands us the full user row plus the
    // session token, and whatever is returned here is readable by the browser
    // at /api/auth/session. `role` is fresh on every request.
    session({ session, user }) {
      return {
        expires: session.expires,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: (user as { role?: UserRole }).role ?? "user",
        },
      };
    },
  },
});
