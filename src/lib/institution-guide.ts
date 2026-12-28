import type { Institution } from "./db/schema";
import { formatDay, paymentSetUp } from "./trials";

/**
 * The instructions for whoever looks after an institution's access. One copy,
 * used on /institutions, after sign-up, on the dashboard and in the email, so
 * they never say different things.
 */

export type GuideStep = { title: string; body: string };

export function institutionGuide(opts: {
  /** Already formatted, such as "£3,000". */
  price: string;
  /** Leave out for the public page, which speaks to every institution. */
  institution?: Institution;
  domains?: string[];
}): GuideStep[] {
  const { price, institution: i } = opts;
  const address = opts.domains?.length
    ? `${addressList(opts.domains)} address`
    : "institution email address";
  const until = i?.trialEndsAt ? formatDay(i.trialEndsAt) : null;
  const inTrial = !i || i.status === "trialing";
  return [
    {
      title: "Open your dashboard",
      body: "Enter your work email on the administrator sign-in page and we'll email you a secure link each time.",
    },
    {
      title: "Tell your staff and students",
      body: "Copy the ready-written message from your dashboard and send it to them.",
    },
    {
      title: "They sign in themselves",
      body: `They go to revivalpress.co.uk/sign-in, enter their ${address} and click the link we email them. You don't need to add anyone or share a password.`,
    },
    {
      title: "They start reading",
      body: inTrial
        ? `Every article in both journals can be read online during the free trial period${until ? ` until ${until}` : ""}. PDF downloads are allowed after the first yearly payment.`
        : "Every article in both journals can be read online. PDF downloads are allowed after the first yearly payment.",
    },
    {
      title: "Check your email domains",
      body: "If students use a different email ending, tell us and we'll add it.",
    },
    ...(i && (paymentSetUp(i) || !inTrial)
      ? []
      : [
          {
            title: until ? `Set up payment before ${until}` : "Set up payment",
            body: `It's ${price} a year for both journals. Nothing is charged before ${until ? "then" : "the trial ends"}.`,
          },
        ]),
    {
      title: "Look after payment",
      body: "Use your dashboard to change the card or download receipts.",
    },
    {
      title: "Add a second administrator",
      body: "They can manage access if you're away.",
    },
  ];
}

/** "@soas.ac.uk or @student.soas.ac.uk" */
export function addressList(domains: string[]): string {
  return domains.map((d) => `@${d}`).join(" or ");
}

/** What an administrator can paste into an email to everyone. */
export function readerMessage(name: string, domains: string[]): string {
  return `${name} now has access to the Revival Press journals: Legal Transformation in Muslim Societies, and Islamic International Law and Global Affairs. To read them, go to revivalpress.co.uk/sign-in, enter your ${addressList(domains)} email address and click the link you're sent.`;
}
