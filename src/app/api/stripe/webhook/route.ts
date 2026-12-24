import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { stripe } from "@/lib/stripe";
import { syncInstitution } from "@/lib/institution-trial";
import { db, schema } from "@/lib/db/client";
import type { SubscriptionStatus, SubscriptionTier } from "@/lib/db/schema";

export const runtime = "nodejs";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

const TIERS: readonly SubscriptionTier[] = ["ltims", "iilga", "all"];

async function upsertSubscription(sub: Stripe.Subscription) {
  // An institution's trial belongs to no single reader; see institution-trial.
  if (sub.metadata?.kind === "institution") {
    await syncInstitution(sub.id);
    return;
  }
  const item = sub.items.data[0];
  if (!item) return;
  const priceId = item.price.id;
  // Written by our own checkout route, never by the browser.
  const tier = TIERS.find((t) => t === sub.metadata?.tier);
  if (!tier) {
    console.warn("Stripe webhook: subscription has no known tier", sub.id);
    return;
  }

  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // Look up the user by stored stripeCustomerId; fall back to the
  // userId attached in subscription metadata.
  let userId = sub.metadata?.userId as string | undefined;
  if (!userId) {
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.stripeCustomerId, customerId))
      .limit(1);
    userId = user?.id;
  }
  if (!userId) {
    console.warn(
      "Stripe webhook: could not resolve user for subscription",
      sub.id,
    );
    return;
  }

  // Lives on the item, not the subscription, in current Stripe API versions.
  const currentPeriodEnd = item.current_period_end;

  const values = {
    userId,
    stripeCustomerId: customerId,
    stripeSubscriptionId: sub.id,
    stripePriceId: priceId,
    status: sub.status as SubscriptionStatus,
    tier,
    currentPeriodEnd: currentPeriodEnd
      ? new Date(currentPeriodEnd * 1000)
      : null,
    // The customer portal now cancels by setting cancel_at to the period end
    // and leaves cancel_at_period_end false, so either one means "ending".
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at != null,
    updatedAt: new Date(),
  };

  // Single atomic upsert on the stripeSubscriptionId unique constraint.
  // Stripe retries webhooks, and a select-then-insert would race two
  // concurrent deliveries into duplicate rows.
  await db
    .insert(schema.subscriptions)
    .values(values)
    .onConflictDoUpdate({
      target: schema.subscriptions.stripeSubscriptionId,
      set: values,
    });
}

/**
 * Grants a one-off purchase. This is the ONLY place access is granted — the
 * checkout route just starts the payment, and the browser returning to a
 * success URL proves nothing.
 *
 * `mode: "subscription"` sessions also fire this event; those are ignored here
 * and handled by the subscription branch instead.
 */
async function recordPurchase(session: Stripe.Checkout.Session) {
  if (session.mode !== "payment") return;
  if (session.payment_status !== "paid") return;

  const userId = session.metadata?.userId;
  const itemType = session.metadata?.itemType as
    | "article"
    | "issue"
    | undefined;
  const itemId = session.metadata?.itemId;

  if (!userId || !itemId || (itemType !== "article" && itemType !== "issue")) {
    console.warn("Stripe webhook: purchase session missing metadata", session.id);
    return;
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const values = {
    userId,
    itemType,
    itemId,
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    amountPence: session.amount_total ?? 0,
    currency: session.currency ?? "gbp",
    status: "paid" as const,
    updatedAt: new Date(),
  };

  // Idempotent on the session id: Stripe retries webhooks, and a replay must
  // not create a second purchase row.
  await db
    .insert(schema.purchases)
    .values(values)
    .onConflictDoUpdate({
      target: schema.purchases.stripeCheckoutSessionId,
      set: values,
    });
}

/**
 * Revokes access when a purchase is refunded. Without this a refunded reader
 * keeps the article forever.
 */
async function revokeRefundedPurchase(charge: Stripe.Charge) {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : (charge.payment_intent?.id ?? null);
  if (!paymentIntentId) return;
  // Partial refunds leave the purchase intact; only a full refund revokes.
  if (charge.amount_refunded < charge.amount) return;

  await db
    .update(schema.purchases)
    .set({ status: "refunded", updatedAt: new Date() })
    .where(eq(schema.purchases.stripePaymentIntentId, paymentIntentId));
}

export async function POST(req: Request) {
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 503 },
    );
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown";
    return NextResponse.json(
      { error: `Invalid signature: ${message}` },
      { status: 400 },
    );
  }

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await upsertSubscription(event.data.object as Stripe.Subscription);
      break;
    case "checkout.session.completed":
      await recordPurchase(event.data.object as Stripe.Checkout.Session);
      break;
    case "charge.refunded":
      await revokeRefundedPurchase(event.data.object as Stripe.Charge);
      break;
    default:
      // No-op for events we don't care about
      break;
  }

  return NextResponse.json({ received: true });
}
