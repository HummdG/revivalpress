import "server-only";
import { eq, and, inArray, gt, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "./db/client";
import type {
  SubscriptionStatus,
  SubscriptionTier,
} from "./db/schema";
import { auth } from "./auth";

const ACTIVE_STATUSES: SubscriptionStatus[] = ["active", "trialing"];

export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

export async function getActiveSubscriptionsForUser(userId: string) {
  return db
    .select()
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.userId, userId),
        inArray(schema.subscriptions.status, ACTIVE_STATUSES),
      ),
    );
}

/** Complimentary access (see accessGrants) that is running right now. */
export async function getActiveGrantsForUser(userId: string) {
  const now = new Date();
  return db
    .select()
    .from(schema.accessGrants)
    .where(
      and(
        eq(schema.accessGrants.userId, userId),
        lte(schema.accessGrants.startsAt, now),
        or(isNull(schema.accessGrants.endsAt), gt(schema.accessGrants.endsAt, now)),
      ),
    );
}

export async function userHasAccessTo(
  userId: string,
  tier: SubscriptionTier,
): Promise<boolean> {
  const [subs, grants] = await Promise.all([
    getActiveSubscriptionsForUser(userId),
    getActiveGrantsForUser(userId),
  ]);
  return [...subs, ...grants].some((s) => s.tier === "all" || s.tier === tier);
}
