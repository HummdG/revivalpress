import type { Institution } from "@/lib/db/schema";
import { formatDay, type InstitutionReminder } from "@/lib/trials";
import { SITE_URL, type EmailContent } from "./layout";

/** Emails about free trials. Plain text throughout; layout.ts escapes it. */

const priceEnquiry = (contactEmail: string, institution: string) =>
  `mailto:${contactEmail}?subject=${encodeURIComponent(
    `Revival Press subscription for ${institution}`,
  )}`;

export function institutionWelcomeEmail(
  i: Institution,
  domains: string[],
): EmailContent {
  const addresses = domains.map((d) => `@${d}`).join(" or ");
  return {
    subject: `${i.name}: your Revival Press trial has started`,
    preview: `Free access for everyone at ${i.name}.`,
    eyebrow: "Institutional access",
    heading: "Your free trial has started.",
    body: [
      `Everyone at ${i.name} can now read our journals online${
        i.trialEndsAt ? ` until ${formatDay(i.trialEndsAt)}` : ""
      }.`,
      `To get in, colleagues and students sign in at ${SITE_URL}/sign-in with their ${addresses} email address. There is nothing to set up for each person.`,
      "Articles can be read on the site during the trial. PDF downloads come with a paid subscription.",
    ],
    button: { label: "Start reading", href: `${SITE_URL}/journals` },
    note: "No card is needed, and the trial ends by itself. Nothing is charged.",
    footer: `You're receiving this because you started a trial for ${i.name}.`,
  };
}

export function institutionReminderEmail(
  i: Institution,
  kind: InstitutionReminder,
  contactEmail: string,
): EmailContent {
  const day = i.trialEndsAt ? formatDay(i.trialEndsAt) : "soon";
  const ended = kind === "ended";
  return {
    subject: ended
      ? `${i.name}: your Revival Press trial has ended`
      : `${i.name}: your Revival Press trial ends on ${day}`,
    preview: "Contact us for a price for your institution.",
    eyebrow: "Institutional access",
    heading: ended ? "Your free trial has ended." : `Your trial ends on ${day}.`,
    body: [
      ended
        ? `People at ${i.name} can no longer read our journals through the trial.`
        : `After that, people at ${i.name} will no longer be able to read our journals through the trial.`,
      `The price depends on your institution. Contact us and we'll agree one with you. A subscription ${
        ended ? "brings access back" : "keeps access going"
      } and adds PDF downloads.`,
    ],
    button: {
      label: "Contact us for a price",
      href: priceEnquiry(contactEmail, i.name),
    },
    note: `Or write to ${contactEmail}. Nothing is charged automatically.`,
    footer: `You're receiving this because you started a trial for ${i.name}.`,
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
