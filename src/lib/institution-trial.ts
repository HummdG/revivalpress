import "server-only";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, schema } from "./db/client";
import type { Institution, InstitutionStatus } from "./db/schema";
import { SITE_URL } from "./email/layout";
import { claimTrialEmail, sendTrialEmailOnce } from "./email/send";
import {
  institutionWelcomeEmail,
  newInstitutionNotice,
  paymentSetUpNotice,
} from "./email/trials";
import { getInstitutionDomains, listInstitutionAdmins } from "./institution-admins";
import { INSTITUTIONS_CONTACT_EMAIL } from "./institutions";
import { CURRENCY, INSTITUTION_PRICE } from "./purchases";
import { stripe } from "./stripe";
import { firstPaymentDate, institutionTrialEnd } from "./trials";

/**
 * An institution's yearly subscription. Checkout takes a card, nothing is paid
 * during the trial, and Stripe charges the card when it ends.
 *
 * Starting it here opens nothing. Like every other kind of access, it begins
 * when Stripe's webhook calls syncInstitution().
 *
 * The first institutions began with a subscription that cost nothing and had
 * no card. Those run to their date and stop, unless an administrator sets up
 * payment from the dashboard; the new subscription then replaces the old one.
 */

const LIVE: Stripe.Subscription.Status[] = ["trialing", "active", "past_due"];

const priceOf = (sub: Stripe.Subscription) =>
  sub.items.data[0]?.price.unit_amount ?? 0;

const isLive = (sub: Stripe.Subscription) => LIVE.includes(sub.status);

/** Payment is already set up, though our own record may not show it yet. */
export class AlreadySetUpError extends Error {}

/** Where to send the browser to enter card details. */
export async function startInstitutionCheckout(
  i: Institution,
  paths: { success: string; cancel: string },
): Promise<string> {
  if (!Number.isInteger(INSTITUTION_PRICE) || INSTITUTION_PRICE <= 0) {
    throw new Error("Invalid INSTITUTION_PRICE_PENCE.");
  }

  let customer = i.stripeCustomerId;
  if (!customer) {
    customer = (
      await stripe.customers.create(
        {
          email: i.contactEmail,
          name: i.name,
          metadata: { kind: "institution", institutionId: i.id },
        },
        { idempotencyKey: `institution-customer-${i.id}-${i.contactEmail}` },
      )
    ).id;
    await db
      .update(schema.institutions)
      .set({ stripeCustomerId: customer })
      .where(eq(schema.institutions.id, i.id));
  } else if (i.status === "pending") {
    // A colleague may have taken over a sign-up that was never finished.
    await stripe.customers.update(customer, {
      email: i.contactEmail,
      name: i.name,
    });
  }

  // Asked of Stripe, not our table: the webhook may still be on its way, and a
  // second subscription would mean a second yearly charge.
  const existing = await stripe.subscriptions.list({ customer, limit: 100 });
  if (existing.data.some((s) => isLive(s) && priceOf(s) > 0)) {
    throw new AlreadySetUpError();
  }
  // Two open payment pages could both be completed.
  const open = await stripe.checkout.sessions.list({
    customer,
    status: "open",
    limit: 100,
  });
  await Promise.all(
    open.data.map((s) => stripe.checkout.sessions.expire(s.id)),
  );

  const firstPayment =
    i.status === "pending" ? institutionTrialEnd(new Date()) : firstPaymentDate(i);
  const metadata = { kind: "institution", institutionId: i.id };
  const session = await stripe.checkout.sessions.create({
    customer,
    mode: "subscription",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: INSTITUTION_PRICE,
          recurring: { interval: "year" },
          product_data: {
            name: "Revival Press: both journals, institutional subscription",
          },
        },
      },
    ],
    billing_address_collection: "required",
    customer_update: { address: "auto" },
    success_url: `${SITE_URL}${paths.success}`,
    cancel_url: `${SITE_URL}${paths.cancel}`,
    subscription_data: {
      ...(firstPayment
        ? { trial_end: Math.floor(firstPayment.getTime() / 1000) }
        : {}),
      metadata,
    },
    metadata,
  });
  if (!session.url) throw new Error("Stripe gave no payment page.");
  return session.url;
}

/**
 * Copies a subscription's current state from Stripe. Asks Stripe rather than
 * trusting the event, because events can arrive late or out of order and an
 * old one must not reopen access that has ended.
 *
 * The row is locked while this runs, so two events at once cannot both decide
 * that theirs is the institution's subscription.
 */
export async function syncInstitution(subscriptionId: string) {
  const result = await db.transaction(async (tx) => {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const institutionId = sub.metadata?.institutionId;
    if (!institutionId) {
      console.warn("Stripe webhook: institution subscription has no id", sub.id);
      return null;
    }
    const [current] = await tx
      .select()
      .from(schema.institutions)
      .where(eq(schema.institutions.id, institutionId))
      .for("update");
    if (!current) {
      console.warn("Stripe webhook: unknown institution", institutionId);
      return null;
    }

    const previousId = current.stripeSubscriptionId;
    if (previousId && previousId !== sub.id) {
      // About one that has been replaced: nothing to copy.
      if (!isLive(sub)) return null;
      const previous = await stripe.subscriptions.retrieve(previousId);
      if (isLive(previous) && priceOf(previous) > 0) {
        // Never two yearly charges for one institution.
        if (priceOf(sub) > 0) {
          console.error("Cancelling a duplicate institution subscription", sub.id);
          await stripe.subscriptions.cancel(sub.id);
        }
        return null;
      }
      // An old free trial must not take over from anything newer.
      if (priceOf(sub) === 0) return null;
      if (isLive(previous)) await stripe.subscriptions.cancel(previousId);
    }

    const item = sub.items.data[0];
    const date = (seconds: number | null | undefined) =>
      seconds ? new Date(seconds * 1000) : null;
    const [updated] = await tx
      .update(schema.institutions)
      .set({
        stripeSubscriptionId: sub.id,
        status: sub.status as InstitutionStatus,
        // Kept when a later subscription has no trial of its own.
        trialEndsAt: date(sub.trial_end) ?? current.trialEndsAt,
        pricePence: priceOf(sub),
        currentPeriodStart: date(item?.current_period_start),
        currentPeriodEnd: date(item?.current_period_end),
        // The customer portal cancels by setting cancel_at instead.
        cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at != null,
        updatedAt: new Date(),
      })
      .where(eq(schema.institutions.id, current.id))
      .returning();
    return {
      row: updated,
      replaced: Boolean(previousId && previousId !== sub.id),
    };
  });
  if (!result) return;
  // Access has started either way, so a failed email is only logged. The daily
  // job tries the start emails again.
  try {
    if (result.replaced) {
      // They were welcomed when they first signed up.
      await claimTrialEmail(subscriptionId, "welcome");
      await claimTrialEmail(subscriptionId, "admin-notice");
      await sendTrialEmailOnce(
        subscriptionId,
        "payment-notice",
        INSTITUTIONS_CONTACT_EMAIL,
        paymentSetUpNotice(result.row),
      );
    } else {
      await sendInstitutionStartEmails(result.row);
    }
  } catch (err) {
    console.error("Institution email failed", err);
  }
}

/** Everyone who should hear about this institution's trial and payments. */
export async function institutionRecipients(i: Institution): Promise<string[]> {
  const admins = await listInstitutionAdmins(i.id);
  return admins.length ? admins.map((a) => a.email) : [i.contactEmail];
}

/** The instructions to its administrators and the notice to us. Each once. */
export async function sendInstitutionStartEmails(i: Institution): Promise<number> {
  if (!i.stripeSubscriptionId || i.status !== "trialing") return 0;
  const domains = await getInstitutionDomains(i.id);
  const sent = [
    await sendTrialEmailOnce(
      i.stripeSubscriptionId,
      "welcome",
      await institutionRecipients(i),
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

/** "Visa ending 4242", or null if Stripe can't say. Only for showing. */
export async function institutionCard(i: Institution): Promise<string | null> {
  if (!i.stripeSubscriptionId || !i.stripeCustomerId) return null;
  try {
    const [sub, customer] = await Promise.all([
      stripe.subscriptions.retrieve(i.stripeSubscriptionId, {
        expand: ["default_payment_method"],
      }),
      stripe.customers.retrieve(i.stripeCustomerId, {
        expand: ["invoice_settings.default_payment_method"],
      }),
    ]);
    // The subscription's own card is the one charged, if it has one.
    const method =
      sub.default_payment_method ??
      (customer.deleted ? null : customer.invoice_settings.default_payment_method);
    if (!method || typeof method === "string" || !method.card) return null;
    const brand = method.card.brand;
    return `${brand.charAt(0).toUpperCase()}${brand.slice(1)} ending ${method.card.last4}`;
  } catch (err) {
    console.error("Could not read an institution's card", i.id, err);
    return null;
  }
}
