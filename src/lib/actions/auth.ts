"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import {
  SESSION_COOKIE,
  promoteFromAllowList,
  signIn,
  signOut,
} from "@/lib/auth";
import { allowAttempt, clearPasswordAttempts } from "@/lib/auth-attempts";
import { requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db/client";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/password";
import { PASSWORD_MAX, passwordProblem } from "@/lib/password-rules";
import { getPasswordStatus } from "@/lib/password-status";
import { destinationFor, withNext } from "@/lib/safe-next";

export type AuthFormState = { error?: string; email?: string };

const TOO_MANY =
  "Too many attempts. Wait 15 minutes, or sign in with an emailed link.";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

const emailFrom = (formData: FormData) =>
  text(formData, "email").trim().toLowerCase();

/**
 * Auth.js's credentials provider can't be used here: it issues a JWT, not a
 * database session. This creates the same row and cookie an emailed link does,
 * so everything that reads the session is unaffected.
 */
export async function signInWithPassword(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = emailFrom(formData);
  const password = text(formData, "password");
  // One message for every failure, so it can't be used to find accounts.
  const failed = {
    error: "That email and password don't match. Try again, or reset it below.",
    email,
  };
  if (!email || !password || password.length > PASSWORD_MAX) return failed;
  if (!(await allowAttempt("password", email))) {
    return { error: TOO_MANY, email };
  }

  const [row] = await db
    .select({
      id: schema.users.id,
      hash: schema.passwords.hash,
      temporaryUntil: schema.passwords.temporaryUntil,
    })
    .from(schema.users)
    .leftJoin(schema.passwords, eq(schema.passwords.userId, schema.users.id))
    .where(eq(schema.users.email, email))
    .limit(1);
  const correct = await verifyPassword(password, row?.hash);
  if (!row || !correct) return failed;

  const oneTime = row.temporaryUntil !== null;
  if (oneTime) {
    // Only someone holding the right password is told this.
    if (row.temporaryUntil! < new Date()) {
      return {
        error:
          "That one-time password has expired. Choose \u201cForgot password?\u201d below to get a link instead.",
        email,
      };
    }
    if (!(await spendOneTimePassword(row.id, row.hash!))) return failed;
  } else if (row.hash && needsRehash(row.hash)) {
    // Passwords imported from the old site are upgraded on first use.
    await db
      .update(schema.passwords)
      .set({ hash: await hashPassword(password), updatedAt: new Date() })
      .where(eq(schema.passwords.userId, row.id));
  }

  await clearPasswordAttempts(email);
  await promoteFromAllowList(row.id, email);

  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_COOKIE.maxAgeSeconds * 1000);
  await db
    .insert(schema.sessions)
    .values({ sessionToken, userId: row.id, expires });
  (await cookies()).set(SESSION_COOKIE.name, sessionToken, {
    ...SESSION_COOKIE.options,
    expires,
  });

  const [user] = await db
    .select({ role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, row.id))
    .limit(1);
  redirect(
    oneTime
      ? withNext("/set-password", formData.get("next"))
      : destinationFor(user?.role ?? "user", formData.get("next")),
  );
}

/**
 * Spends a one-time password. False if it was used in the meantime. It was
 * only ever sent to their inbox, so using it proves the same as an emailed
 * link, and is recorded the same way: that is what lets them choose their own.
 */
async function spendOneTimePassword(userId: string, hash: string) {
  return db.transaction(async (tx) => {
    const spent = await tx
      .delete(schema.passwords)
      .where(
        and(
          eq(schema.passwords.userId, userId),
          eq(schema.passwords.hash, hash),
        ),
      )
      .returning({ userId: schema.passwords.userId });
    if (spent.length === 0) return false;
    await tx
      .update(schema.users)
      .set({ emailVerified: new Date() })
      .where(eq(schema.users.id, userId));
    return true;
  });
}

/** Rate limited in the signIn callback in src/lib/auth.ts. */
export async function sendSignInLink(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = emailFrom(formData);
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    return { error: "Enter your email address.", email };
  }
  const path =
    formData.get("purpose") === "reset" ? "/set-password" : "/sign-in";
  // Links return to /sign-in, which knows the person's role and forwards them.
  await signIn("resend", {
    email,
    redirectTo: withNext(path, formData.get("next")),
  });
  return {};
}

export async function setPassword(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const session = await requireUser("/account");
  const status = await getPasswordStatus(session.userId);
  if (!status.email) return { error: "This account has no email address." };

  const password = text(formData, "password");
  const problem = passwordProblem(password, status.email);
  if (problem) return { error: problem };
  if (password !== text(formData, "confirm")) {
    return { error: "The two passwords don't match." };
  }

  // Being signed in is not enough: otherwise anyone at an unlocked computer
  // could take the account over.
  if (!status.usedLinkRecently) {
    const current = text(formData, "current");
    if (!status.hash || current.length > PASSWORD_MAX) {
      return { error: "Use the emailed link first, then choose a password." };
    }
    if (!(await allowAttempt("password", status.email))) {
      return { error: TOO_MANY };
    }
    if (!(await verifyPassword(current, status.hash))) {
      return { error: "Your current password isn't right." };
    }
    await clearPasswordAttempts(status.email);
  }

  const hash = await hashPassword(password);
  const token = (await cookies()).get(SESSION_COOKIE.name)?.value ?? "";
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.passwords)
      .values({ userId: session.userId, hash })
      .onConflictDoUpdate({
        target: schema.passwords.userId,
        set: { hash, temporaryUntil: null, updatedAt: new Date() },
      });
    // Anyone else signed in as this person is signed out.
    await tx
      .delete(schema.sessions)
      .where(
        and(
          eq(schema.sessions.userId, session.userId),
          ne(schema.sessions.sessionToken, token),
        ),
      );
  });

  redirect(destinationFor(session.role, formData.get("next")));
}

export async function signOutToHome() {
  await signOut({ redirectTo: "/" });
}
