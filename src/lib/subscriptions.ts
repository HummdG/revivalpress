import "server-only";
import { eq, and, inArray, gt, isNull, lte, notInArray, or } from "drizzle-orm";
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

/**
 * The journals this reader has already subscribed to or tried. Each gives one
 * free trial per person, so these go straight to paying. A checkout that never
 * finished does not count.
 */
export async function getTriedTiers(
  userId: string,
): Promise<Set<SubscriptionTier>> {
  const rows = await db
    .select({ tier: schema.subscriptions.tier })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.userId, userId),
        notInArray(schema.subscriptions.status, [
          "incomplete",
          "incomplete_expired",
        ]),
      ),
    );
  return new Set(rows.map((r) => r.tier));
}

export function canTryJournal(
  tried: Set<SubscriptionTier>,
  tier: SubscriptionTier,
): boolean {
  return !tried.has(tier) && !tried.has("all");
}
