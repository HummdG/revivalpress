import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { SUBSCRIPTION_PRICE, CURRENCY } from "@/lib/purchases";
import {
  canTryJournal,
  getActiveSubscriptionsForUser,
  getTriedTiers,
} from "@/lib/subscriptions";
import { READER_TRIAL_DAYS } from "@/lib/trials";
import { getJournals } from "@/lib/content";
import { db, schema } from "@/lib/db/client";
import type { SubscriptionTier } from "@/lib/db/schema";

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured on the server" },
      { status: 503 },
    );
  }

  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let body: { tier?: SubscriptionTier } = {};
  try {
    body = (await req.json()) as { tier?: SubscriptionTier };
  } catch {
    // empty body OK; tier will be undefined
  }
  const tier = body.tier;
  // Each journal is sold separately, as on the original site, so the tier must
  // belong to a real journal.
  const journal = tier
    ? (await getJournals()).find((j) => j.subscriptionTier === tier)
    : undefined;
  if (!tier || !journal) {
    return NextResponse.json(
      { error: "Invalid or missing tier" },
      { status: 400 },
    );
  }
  if (!Number.isInteger(SUBSCRIPTION_PRICE) || SUBSCRIPTION_PRICE <= 0) {
    throw new Error("Invalid SUBSCRIPTION_PRICE_PENCE.");
  }

  const active = await getActiveSubscriptionsForUser(session.user.id);
  if (active.some((s) => s.tier === "all" || s.tier === tier)) {
    return NextResponse.json(
      { error: "You already subscribe to this journal." },
      { status: 409 },
    );
  }

  // Decided here from our own records, never from anything the browser sends.
  const offerTrial = canTryJournal(await getTriedTiers(session.user.id), tier);

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.user.id))
    .limit(1);

  let customerId = user?.stripeCustomerId ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: session.user.email,
      name: session.user.name ?? undefined,
      metadata: { userId: session.user.id },
    });
    customerId = customer.id;
    await db
      .update(schema.users)
      .set({ stripeCustomerId: customerId })
      .where(eq(schema.users.id, session.user.id));
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    req.headers.get("origin") ??
    "http://localhost:3000";

  const checkout = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: SUBSCRIPTION_PRICE,
          recurring: { interval: "year" },
          product_data: { name: `${journal.title} — yearly subscription` },
        },
      },
    ],
    success_url: `${origin}/account?checkout=success`,
    cancel_url: `${origin}/account?checkout=cancelled`,
    allow_promotion_codes: true,
    subscription_data: {
      // Checkout still takes a card; Stripe charges it when the trial ends.
      ...(offerTrial ? { trial_period_days: READER_TRIAL_DAYS } : {}),
      metadata: { userId: session.user.id, tier },
    },
    metadata: { userId: session.user.id, tier },
  });

  return NextResponse.json({ url: checkout.url });
}
