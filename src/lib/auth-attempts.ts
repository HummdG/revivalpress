import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { and, count, eq, gt, inArray, lt } from "drizzle-orm";
import { db, schema } from "./db/client";
import type { AuthAttemptKind } from "./db/schema";

const WINDOW_MS = 15 * 60 * 1000;
const LIMITS: Record<AuthAttemptKind, { email: number; ip: number }> = {
  password: { email: 10, ip: 30 },
  link: { email: 3, ip: 10 },
};

const hashKey = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const emailKey = (email: string) => hashKey(`email:${email}`);

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Records an attempt and says whether it is within the limits. Recorded
 * BEFORE the password is checked, so a burst of parallel guesses cannot all
 * slip in under the limit.
 */
export async function allowAttempt(
  kind: AuthAttemptKind,
  email: string,
): Promise<boolean> {
  const byEmail = emailKey(email);
  const byIp = hashKey(`ip:${await clientIp()}`);
  const t = schema.authAttempts;
  const since = new Date(Date.now() - WINDOW_MS);

  await db.delete(t).where(lt(t.createdAt, since));
  await db.insert(t).values([
    { kind, key: byEmail },
    { kind, key: byIp },
  ]);
  const rows = await db
    .select({ key: t.key, n: count() })
    .from(t)
    .where(
      and(
        eq(t.kind, kind),
        inArray(t.key, [byEmail, byIp]),
        gt(t.createdAt, since),
      ),
    )
    .groupBy(t.key);
  const used = (key: string) => rows.find((r) => r.key === key)?.n ?? 0;
  return (
    used(byEmail) <= LIMITS[kind].email && used(byIp) <= LIMITS[kind].ip
  );
}

/** After a correct password, so ordinary typos don't add up. */
export async function clearPasswordAttempts(email: string): Promise<void> {
  const t = schema.authAttempts;
  await db
    .delete(t)
    .where(and(eq(t.kind, "password"), eq(t.key, emailKey(email))));
}
