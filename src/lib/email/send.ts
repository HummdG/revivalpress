import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { emailHtml, emailText, type EmailContent } from "./layout";

export async function sendEmail(
  to: string | string[],
  email: EmailContent,
  idempotencyKey: string,
) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM ?? "noreply@revivalpress.co.uk",
      to,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      subject: email.subject,
      html: emailHtml(email),
      text: emailText(email),
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
}

/**
 * Records a trial email as sent. False if it already was. Also used on its own
 * to make sure an email never goes out.
 */
export async function claimTrialEmail(
  subscriptionId: string,
  kind: string,
): Promise<boolean> {
  const claimed = await db
    .insert(schema.trialEmails)
    .values({ stripeSubscriptionId: subscriptionId, kind })
    .onConflictDoNothing()
    .returning({ kind: schema.trialEmails.kind });
  return claimed.length > 0;
}

/**
 * Sends one kind of email about one trial, once. Claimed before sending, since
 * Stripe repeats webhooks and two runs may overlap; the claim is given back if
 * sending fails, so the next daily run tries again.
 */
export async function sendTrialEmailOnce(
  subscriptionId: string,
  kind: string,
  to: string | string[],
  email: EmailContent,
): Promise<boolean> {
  if (!(await claimTrialEmail(subscriptionId, kind))) return false;
  try {
    await sendEmail(to, email, `trial-${subscriptionId}-${kind}`);
    return true;
  } catch (err) {
    await db
      .delete(schema.trialEmails)
      .where(
        and(
          eq(schema.trialEmails.stripeSubscriptionId, subscriptionId),
          eq(schema.trialEmails.kind, kind),
        ),
      );
    throw err;
  }
}
