import "server-only";
import Stripe from "stripe";

const apiKey = process.env.STRIPE_SECRET_KEY;

// We construct the Stripe client even when the key is missing so the module
// can be imported safely at build time. Route handlers gate every call with
// `isStripeConfigured()` and respond 503 when the key is absent.
export const stripe = new Stripe(apiKey || "sk_test_placeholder", {
  apiVersion: "2026-04-22.dahlia",
  appInfo: { name: "Revival Press" },
});

// tierForJournalSlug() lived here and matched on hardcoded journal slugs. The
// mapping now lives on the `journal.subscriptionTier` column and is read in
// src/lib/access.ts, so a journal created through the admin UI can be gated.

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/**
 * Returns the user's Stripe customer id, creating it on first use.
 *
 * Shared by the subscription and one-off purchase flows so a reader who
 * subscribes and also buys an article ends up as one customer in Stripe
 * rather than two.
 */
export async function ensureStripeCustomer(user: {
  id: string;
  email: string;
  name?: string | null;
}): Promise<string> {
  const { db, schema } = await import("./db/client");
  const { eq } = await import("drizzle-orm");

  const [row] = await db
    .select({ stripeCustomerId: schema.users.stripeCustomerId })
    .from(schema.users)
    .where(eq(schema.users.id, user.id))
    .limit(1);

  if (row?.stripeCustomerId) return row.stripeCustomerId;

  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId: user.id },
  });

  await db
    .update(schema.users)
    .set({ stripeCustomerId: customer.id })
    .where(eq(schema.users.id, user.id));

  return customer.id;
}

/** The thing asked about no longer exists in Stripe. */
export const isStripeMissing = (err: unknown) =>
  err instanceof Stripe.errors.StripeError && err.code === "resource_missing";
