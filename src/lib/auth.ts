import "server-only";
import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Resend from "next-auth/providers/resend";
import { and, eq, ne } from "drizzle-orm";
import { db } from "./db/client";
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

export const { auth, handlers, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  }),
  session: { strategy: "database" },
  pages: {
    signIn: "/sign-in",
    verifyRequest: "/verify-request",
  },
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: RESEND_FROM,
    }),
  ],
  trustHost: true,
  events: {
    // An event, not the signIn callback: the callback runs BEFORE a new user is
    // inserted, so on a first sign-in there would be no row to promote.
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!user.id || !email) return;

      if (ADMIN_EMAILS.includes(email)) {
        await db
          .update(schema.users)
          .set({ role: "admin" })
          .where(
            and(eq(schema.users.id, user.id), ne(schema.users.role, "admin")),
          );
      } else if (EDITOR_EMAILS.includes(email)) {
        // Only lifts a plain reader; never demotes an existing admin.
        await db
          .update(schema.users)
          .set({ role: "editor" })
          .where(
            and(eq(schema.users.id, user.id), eq(schema.users.role, "user")),
          );
      }
    },
  },
  callbacks: {
    session({ session, user }) {
      // Database sessions: the adapter has already loaded the full user row,
      // so `role` is fresh on every request at no extra query cost.
      session.user.id = user.id;
      session.user.role = (user as { role?: UserRole }).role ?? "user";
      return session;
    },
  },
});
