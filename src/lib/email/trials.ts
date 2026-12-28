import type { Institution } from "@/lib/db/schema";
import { addressList, institutionGuide } from "@/lib/institution-guide";
import { INSTITUTIONS_CONTACT_EMAIL } from "@/lib/institutions";
import { INSTITUTION_PRICE, formatWholePrice } from "@/lib/purchases";
import {
  OVERDUE_GRACE_DAYS,
  formatDay,
  paymentSetUp,
  type InstitutionReminder,
} from "@/lib/trials";
import { SITE_URL, type EmailContent } from "./layout";

/** Emails about free trials. Plain text throughout; layout.ts escapes it. */

const PRICE = formatWholePrice(INSTITUTION_PRICE);
const DASHBOARD = `${SITE_URL}/institutions/dashboard`;

/** The instructions, sent to whoever manages an institution's access. */
export function institutionGuideEmail(
  i: Institution,
  domains: string[],
): EmailContent {
  return {
    subject: `How to manage ${i.name}'s Revival Press access`,
    preview: "Your dashboard, and what to tell your staff and students.",
    eyebrow: "Institutional access",
    heading: `You're an administrator for ${i.name}.`,
    body: [
      `Everyone with an ${addressList(domains)} address can use ${i.name}'s access to our journals. Here's how to look after it.`,
    ],
    steps: institutionGuide({ price: PRICE, institution: i, domains }),
    button: { label: "Open your dashboard", href: DASHBOARD },
    note: `${paymentNote(i)}Need an invoice or purchase order, or have a question? Reply to this email.`,
    replyTo: INSTITUTIONS_CONTACT_EMAIL,
    footer: `You're receiving this because you manage access for ${i.name}.`,
  };
}

/** Said wherever a charge is coming, so nobody is surprised by it. */
function paymentNote(i: Institution): string {
  if (!paymentSetUp(i) || i.cancelAtPeriodEnd || !i.currentPeriodEnd) return "";
  return `Your card will be charged ${formatWholePrice(i.pricePence)} on ${formatDay(i.currentPeriodEnd)}, and yearly after that, unless you cancel on your dashboard first. `;
}

export function institutionWelcomeEmail(
  i: Institution,
  domains: string[],
): EmailContent {
  return {
    ...institutionGuideEmail(i, domains),
    subject: `${i.name}: your Revival Press trial has started`,
    preview: "How to manage your institution's access.",
    heading: "Your free trial has started.",
    body: [
      `Everyone at ${i.name} can now read our journals online${
        i.trialEndsAt ? ` until ${formatDay(i.trialEndsAt)}` : ""
      }. You're the administrator, so here's how to look after it.`,
    ],
  };
}

/** For a trial that will stop, or has stopped, because no payment follows. */
export function institutionReminderEmail(
  i: Institution,
  kind: InstitutionReminder,
): EmailContent {
  const day = i.trialEndsAt ? formatDay(i.trialEndsAt) : "soon";
  const ended = kind === "ended";
  return {
    subject: ended
      ? `${i.name}: your Revival Press trial has ended`
      : `${i.name}: your Revival Press trial ends on ${day}`,
    preview: `Keep access for everyone for ${PRICE} a year.`,
    eyebrow: "Institutional access",
    heading: ended ? "Your free trial has ended." : `Your trial ends on ${day}.`,
    body: [
      ended
        ? `People at ${i.name} can no longer read our journals through the trial.`
        : `After that, people at ${i.name} will no longer be able to read our journals through the trial.`,
      `To ${
        ended ? "bring access back" : "keep access going"
      } and add PDF downloads, set up payment on your dashboard. It's ${PRICE} a year for both journals and everyone at your institution.`,
    ],
    button: { label: "Open your dashboard", href: DASHBOARD },
    note: "Nothing is charged unless you set up payment. Need an invoice or purchase order instead? Reply to this email.",
    replyTo: INSTITUTIONS_CONTACT_EMAIL,
    footer: `You're receiving this because you manage access for ${i.name}.`,
  };
}

/** Before every yearly payment, or after one has failed. */
export function institutionPaymentEmail(
  i: Institution,
  kind: "charge" | "failed",
): EmailContent {
  const day = i.currentPeriodEnd ? formatDay(i.currentPeriodEnd) : "soon";
  const price = formatWholePrice(i.pricePence);
  const common = {
    eyebrow: "Institutional access",
    button: { label: "Open your dashboard", href: DASHBOARD },
    replyTo: INSTITUTIONS_CONTACT_EMAIL,
    footer: `You're receiving this because you manage access for ${i.name}.`,
  };
  if (kind === "failed") {
    return {
      ...common,
      subject: `${i.name}: your Revival Press payment didn't go through`,
      preview: "Update your card to keep access going.",
      heading: "Your payment didn't go through.",
      body: [
        `We couldn't take the ${price} yearly payment for ${i.name}. People can still read our journals for ${OVERDUE_GRACE_DAYS} days from the date it was due, but PDF downloads are paused.`,
        "Change the card on your dashboard and we'll try again. Some cards have a limit below this amount, so you may need to tell your bank first.",
      ],
      note: "If you'd rather pay by invoice, reply to this email.",
    };
  }
  return {
    ...common,
    subject: `${i.name}: ${price} will be charged on ${day}`,
    preview: "Your yearly Revival Press payment is coming up.",
    heading: `Your next payment is on ${day}.`,
    body: [
      `We'll charge ${price} to your card for a year of both journals for everyone at ${i.name}, including PDF downloads.`,
      `If you don't want to continue, cancel on your dashboard before ${day} and you won't be charged.`,
    ],
    note: "Questions? Reply to this email.",
  };
}

export function readerReminderEmail(opts: {
  journalTitle: string;
  endsAt: Date;
  price: string;
}): EmailContent {
  const day = formatDay(opts.endsAt);
  return {
    subject: `Your free trial ends on ${day}`,
    preview: `Your card will be charged on ${day} unless you cancel.`,
    eyebrow: "Your free trial",
    heading: `Your trial ends on ${day}.`,
    body: [
      `Your free trial of ${opts.journalTitle} then becomes a yearly subscription, and your card is charged ${opts.price} for the year, less any discount you applied at checkout. PDF downloads open at the same time.`,
      `If you don't want to continue, cancel before ${day} and you won't be charged. Open your account with the button below and choose Manage billing.`,
    ],
    button: { label: "Go to my account", href: `${SITE_URL}/account` },
    footer:
      "You're receiving this because you started a free trial with Revival Press.",
  };
}

export function newInstitutionNotice(
  i: Institution,
  domains: string[],
): EmailContent {
  return {
    subject: `New institution trial: ${i.name}`,
    preview: `${i.contactName}, ${i.contactRole}`,
    eyebrow: "Institutions",
    heading: `${i.name} has started a trial.`,
    body: [
      `Contact: ${i.contactName}, ${i.contactRole}, ${i.contactEmail}${
        i.contactPhone ? `, ${i.contactPhone}` : ""
      }.`,
      `Country: ${i.country}. Access for: ${domains.map((d) => `@${d}`).join(", ")}.${
        i.estimatedReaders ? ` Expected readers: ${i.estimatedReaders}.` : ""
      }`,
      ...(i.trialEndsAt ? [`The trial ends on ${formatDay(i.trialEndsAt)}.`] : []),
    ],
    button: { label: "See institutions", href: `${SITE_URL}/admin/institutions` },
    note: "If this doesn't look genuine, you can end the trial there.",
    footer: "Sent to the address that looks after institutions.",
  };
}

/** To us, when an institution that began without a card adds one. */
export function paymentSetUpNotice(i: Institution): EmailContent {
  return {
    subject: `${i.name} has set up payment`,
    preview: `${formatWholePrice(i.pricePence)} a year.`,
    eyebrow: "Institutions",
    heading: `${i.name} has set up payment.`,
    body: [
      `${formatWholePrice(i.pricePence)} a year by card.${
        i.status === "trialing" && i.currentPeriodEnd
          ? ` The first payment is on ${formatDay(i.currentPeriodEnd)}.`
          : ""
      }`,
      "If you have prepared an invoice for them in Stripe, delete it so they aren't asked to pay twice.",
    ],
    button: { label: "See institutions", href: `${SITE_URL}/admin/institutions` },
    footer: "Sent to the address that looks after institutions.",
  };
}
