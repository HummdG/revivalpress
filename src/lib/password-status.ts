import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "./db/client";

const FRESH_MS = 15 * 60 * 1000;

/**
 * What someone must prove before choosing a password. Auth.js stamps
 * `emailVerified` every time an emailed link is used, so a recent stamp means
 * they have just shown they control the inbox.
 */
export async function getPasswordStatus(userId: string) {
  const [row] = await db
    .select({
      email: schema.users.email,
      emailVerified: schema.users.emailVerified,
      hash: schema.passwords.hash,
    })
    .from(schema.users)
    .leftJoin(schema.passwords, eq(schema.passwords.userId, schema.users.id))
    .where(eq(schema.users.id, userId))
    .limit(1);
  return {
    email: row?.email ?? null,
    hash: row?.hash ?? null,
    hasPassword: Boolean(row?.hash),
    usedLinkRecently:
      Date.now() - (row?.emailVerified?.getTime() ?? 0) < FRESH_MS,
  };
}
