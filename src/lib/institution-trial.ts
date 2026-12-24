import "server-only";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, schema } from "./db/client";
import type { Institution, InstitutionStatus } from "./db/schema";
import { sendTrialEmailOnce } from "./email/send";
import { institutionWelcomeEmail, newInstitutionNotice } from "./email/trials";
import { INSTITUTIONS_CONTACT_EMAIL } from "./institutions";
import { CURRENCY } from "./purchases";
import { stripe } from "./stripe";
import { institutionState, institutionTrialEnd } from "./trials";

/**
 * An institution's trial, as a Stripe subscription that costs nothing and
 * cancels itself. There is no card and no price, so it can never charge.
 *
 * Starting it here opens nothing. Like every other kind of access, it begins
 * when Stripe's webhook calls syncInstitution().
 */

const PRODUCT_ID = "revivalpress_institution_access";

export const isStripeMissing = (err: unknown) =>
  err instanceof Stripe.errors.StripeError && err.code === "resource_missing";

/** Stripe needs a product to hang the zero price on. Made on first use. */
async function ensureProduct(): Promise<string> {
  try {
    return (await stripe.products.retrieve(PRODUCT_ID)).id;
  } catch (err) {
    if (!isStripeMissing(err)) throw err;
  }
  try {
    await stripe.products.create({
      id: PRODUCT_ID,
      name: "Institutional access: free trial",
    });
  } catch (err) {
    // Another request made it first.
    if (
      !(err instanceof Stripe.errors.StripeError) ||
      err.code !== "resource_already_exists"
    ) {
      throw err;
    }
  }
  return PRODUCT_ID;
}

/** Safe to call again after a failure: Stripe is asked for the same thing. */
export async function startInstitutionSubscription(i: Institution) {
  let customer = i.stripeCustomerId;
  if (!customer) {
    customer = (
      await stripe.customers.create({
        email: i.contactEmail,
        name: i.name,
        metadata: { kind: "institution", institutionId: i.id },
      })
    ).id;
    await db
      .update(schema.institutions)
      .set({ stripeCustomerId: customer })
      .where(eq(schema.institutions.id, i.id));
  }

  const sub = await stripe.subscriptions.create(
    {
      customer,
      items: [
        {
          price_data: {
            currency: CURRENCY,
            product: await ensureProduct(),
            recurring: { interval: "year" },
            unit_amount: 0,
          },
        },
      ],
      // Counted from the sign-up itself, so a retry sends the same date.
      trial_end: Math.floor(institutionTrialEnd(i.createdAt).getTime() / 1000),
      cancel_at_period_end: true,
      metadata: { kind: "institution", institutionId: i.id },
    },
    { idempotencyKey: `institution-trial-${i.id}-${customer}` },
  );
  await db
    .update(schema.institutions)
    .set({ stripeSubscriptionId: sub.id })
    .where(eq(schema.institutions.id, i.id));
}

/**
 * Copies a trial's current state from Stripe. Asks Stripe rather than trusting
 * the event, because events can arrive late or out of order and an old one
 * must not reopen a trial that has ended.
 */
export async function syncInstitution(subscriptionId: string) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const institutionId = sub.metadata?.institutionId;
  if (!institutionId) {
    console.warn("Stripe webhook: institution trial has no id", sub.id);
    return;
  }
  const [row] = await db
    .update(schema.institutions)
    .set({
      stripeSubscriptionId: sub.id,
      status: sub.status as InstitutionStatus,
      trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
      updatedAt: new Date(),
    })
    .where(eq(schema.institutions.id, institutionId))
    .returning();
  if (!row) {
    console.warn("Stripe webhook: unknown institution", institutionId);
    return;
  }
  // The trial has started either way. The daily job tries failed emails again.
  await sendInstitutionStartEmails(row).catch((err) =>
    console.error("Institution welcome email failed", err),
  );
}

/** The welcome to the contact and the notice to us. Each goes out once. */
export async function sendInstitutionStartEmails(i: Institution): Promise<number> {
  if (!i.stripeSubscriptionId || institutionState(i) !== "trial") return 0;
  const domains = (
    await db
      .select({ domain: schema.institutionDomains.domain })
      .from(schema.institutionDomains)
      .where(eq(schema.institutionDomains.institutionId, i.id))
      .orderBy(schema.institutionDomains.domain)
  ).map((d) => d.domain);
  const sent = [
    await sendTrialEmailOnce(
      i.stripeSubscriptionId,
      "welcome",
      i.contactEmail,
      institutionWelcomeEmail(i, domains),
    ),
    await sendTrialEmailOnce(
      i.stripeSubscriptionId,
      "admin-notice",
      INSTITUTIONS_CONTACT_EMAIL,
      newInstitutionNotice(i, domains),
    ),
  ];
  return sent.filter(Boolean).length;
}
