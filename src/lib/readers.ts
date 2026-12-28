import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db, schema } from "./db/client";
import { readerAccessEmail } from "./email/reader-access";
import { sendEmail } from "./email/send";
import { hashPassword } from "./password";
import { isStaffRole } from "./roles";

const ONE_TIME_DAYS = 7;

/** No 0/O or 1/I/L, since people may type it. 15 of these is about 74 bits. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function oneTimePassword(): string {
  const group = () =>
    Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  return [group(), group(), group()].join("-");
}

/**
 * Adds someone who may read both journals on the site but not download, and
 * emails them how to sign in. A password they chose themselves is never
 * replaced; anyone without one gets a one-time password.
 *
 * Does not decide who may do this.
 */
export async function addReaderAccount(
  address: string,
  addedBy: string | null,
): Promise<{ error?: string; done?: string }> {
  const email = address.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    return { error: "Enter one email address." };
  }

  const password = oneTimePassword();
  const hash = await hashPassword(password);
  const until = new Date(Date.now() + ONE_TIME_DAYS * 24 * 60 * 60 * 1000);

  const outcome = await db.transaction(async (tx) => {
    await tx.insert(schema.users).values({ email }).onConflictDoNothing();
    // Locked, so adding the same person twice at once can't grant twice.
    const [user] = await tx
      .select({ id: schema.users.id, role: schema.users.role })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .for("update");
    if (isStaffRole(user.role)) return "staff" as const;

    const [current] = await tx
      .select({ temporaryUntil: schema.passwords.temporaryUntil })
      .from(schema.passwords)
      .where(eq(schema.passwords.userId, user.id));
    const choseOwn = current !== undefined && current.temporaryUntil === null;

    const now = new Date();
    const [grant] = await tx
      .select({ id: schema.accessGrants.id })
      .from(schema.accessGrants)
      .where(
        and(
          eq(schema.accessGrants.userId, user.id),
          eq(schema.accessGrants.tier, "all"),
          or(
            isNull(schema.accessGrants.endsAt),
            gt(schema.accessGrants.endsAt, now),
          ),
        ),
      )
      .limit(1);
    if (grant && choseOwn) return "already" as const;
    if (!grant) {
      await tx.insert(schema.accessGrants).values({
        userId: user.id,
        tier: "all",
        canDownload: false,
        source: "admin",
        note: addedBy ? `Added by ${addedBy}` : null,
      });
    }
    if (choseOwn) return "own-password" as const;
    await tx
      .insert(schema.passwords)
      .values({ userId: user.id, hash, temporaryUntil: until })
      .onConflictDoUpdate({
        target: schema.passwords.userId,
        set: { hash, temporaryUntil: until, updatedAt: now },
      });
    return "one-time" as const;
  });

  if (outcome === "staff") {
    return { error: `${email} is an editor or admin, so they can already read everything.` };
  }
  if (outcome === "already") {
    return { error: `${email} already has access and has chosen a password.` };
  }

  const oneTime = outcome === "one-time";
  try {
    await sendEmail(
      email,
      readerAccessEmail(email, oneTime ? { password, until } : null),
      `reader-${crypto.randomUUID()}`,
    );
  } catch (err) {
    console.error("Could not email new reader", err);
    return {
      error: oneTime
        ? `${email} was added, but we couldn't email them. Add them again to send a new password.`
        : `${email} was added, but we couldn't email them. They can sign in with the password they already use.`,
    };
  }
  return {
    done: oneTime
      ? `${email} was added. We've emailed them a one-time password.`
      : `${email} was added. They already have an account, so we've told them to sign in with their usual password.`,
  };
}
