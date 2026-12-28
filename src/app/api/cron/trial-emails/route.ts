import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getJournals } from "@/lib/content";
import { db, schema } from "@/lib/db/client";
import { sendTrialEmailOnce } from "@/lib/email/send";
import {
  institutionPaymentEmail,
  institutionReminderEmail,
  readerReminderEmail,
} from "@/lib/email/trials";
import {
  institutionRecipients,
  sendInstitutionStartEmails,
} from "@/lib/institution-trial";
import { SUBSCRIPTION_PRICE, formatPrice } from "@/lib/purchases";
import {
  institutionPaymentNoticeDue,
  institutionReminderDue,
  readerReminderDue,
} from "@/lib/trials";

/**
 * Daily reminders, run by Vercel (see vercel.json). Stripe's own notice comes
 * only three days before a trial ends, too late for an institution that has to
 * get a payment approved.
 *
 * Safe to run at any time and any number of times: each email is recorded.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [institutions, readers, journals] = await Promise.all([
    db
      .select()
      .from(schema.institutions)
      .where(inArray(schema.institutions.status, ["trialing", "active", "past_due", "canceled"])),
    db
      .select({
        subscription: schema.subscriptions,
        email: schema.users.email,
      })
      .from(schema.subscriptions)
      .innerJoin(schema.users, eq(schema.subscriptions.userId, schema.users.id))
      .where(eq(schema.subscriptions.status, "trialing")),
    getJournals(),
  ]);

  let sent = 0;
  let failed = 0;
  // One at a time, within Resend's rate limit. A failure is logged and left
  // for tomorrow, so it cannot hold up everyone after it.
  const attempt = async (send: () => Promise<number | boolean>) => {
    try {
      sent += Number(await send());
    } catch (err) {
      failed += 1;
      console.error("[trial-emails]", err);
    }
  };

  for (const i of institutions) {
    const subscriptionId = i.stripeSubscriptionId;
    if (!subscriptionId) continue;
    await attempt(() => sendInstitutionStartEmails(i));
    const kind = institutionReminderDue(i);
    if (kind) {
      await attempt(async () =>
        sendTrialEmailOnce(
          subscriptionId,
          kind,
          await institutionRecipients(i),
          institutionReminderEmail(i, kind),
        ),
      );
    }
    const payment = institutionPaymentNoticeDue(i);
    if (payment) {
      await attempt(async () =>
        sendTrialEmailOnce(
          subscriptionId,
          payment.key,
          await institutionRecipients(i),
          institutionPaymentEmail(i, payment.kind),
        ),
      );
    }
  }

  for (const { subscription: s, email } of readers) {
    const endsAt = s.currentPeriodEnd;
    if (!email || !endsAt || !readerReminderDue(s)) continue;
    const journal = journals.find((j) => j.subscriptionTier === s.tier);
    await attempt(() =>
      sendTrialEmailOnce(
        s.stripeSubscriptionId,
        "reader-3-days",
        email,
        readerReminderEmail({
          journalTitle: journal?.title ?? "our journals",
          endsAt,
          price: formatPrice(SUBSCRIPTION_PRICE),
        }),
      ),
    );
  }

  // A failure shows up as a failed run in Vercel.
  return NextResponse.json({ sent, failed }, { status: failed ? 500 : 200 });
}
