import type { InstitutionStatus } from "./db/schema";

/**
 * The rules of the free trials, kept free of server imports so they can be
 * tested on their own.
 *
 * Reading and downloading are separate permissions: anyone on a trial reads
 * on the site, and nobody on a trial downloads.
 */

export const READER_TRIAL_DAYS = 7;
export const INSTITUTION_TRIAL_MONTHS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function readerTrialEnd(from = new Date()): Date {
  return new Date(from.getTime() + READER_TRIAL_DAYS * DAY_MS);
}

/** Three calendar months on. 30 November ends on 28 February, not 2 March. */
export function institutionTrialEnd(from: Date): Date {
  const end = new Date(from);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + INSTITUTION_TRIAL_MONTHS);
  const lastDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

export type Entitlement = {
  via: "subscription" | "trial" | "institution" | "purchase" | "reader";
  canDownload: boolean;
};

/** One that allows downloads wins over one that only allows reading. */
export function bestEntitlement(all: Entitlement[]): Entitlement | undefined {
  return all.find((e) => e.canDownload) ?? all[0];
}

type InstitutionTerms = {
  status: InstitutionStatus;
  trialEndsAt: Date | null;
  paidUntil: Date | null;
  pricePence: number;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

/** "overdue": a yearly payment failed. They can still read for a while. */
export type InstitutionState =
  | "starting"
  | "trial"
  | "paid"
  | "overdue"
  | "ended";

/** How long people can still read after a yearly payment fails. */
export const OVERDUE_GRACE_DAYS = 14;

/** Stripe can take a while to tell us that one period became the next. */
const ROLLOVER_MS = DAY_MS;

/** A card is on file and a yearly charge will follow unless they cancel. */
export function paymentSetUp(
  i: Pick<InstitutionTerms, "pricePence" | "status">,
): boolean {
  return (
    i.pricePence > 0 && ["trialing", "active", "past_due"].includes(i.status)
  );
}

export function institutionState(
  i: InstitutionTerms,
  now = new Date(),
): InstitutionState {
  if (i.paidUntil && i.paidUntil > now) return "paid";
  if (i.status === "pending") return "starting";
  // Only where a payment follows: a free trial stops on its date.
  const slack = i.pricePence > 0 && !i.cancelAtPeriodEnd ? ROLLOVER_MS : 0;
  const runs = (until: Date | null, extra: number) =>
    until !== null && until.getTime() + extra > now.getTime();
  if (i.status === "trialing" && runs(i.trialEndsAt, slack)) return "trial";
  if (i.pricePence > 0) {
    if (i.status === "active" && runs(i.currentPeriodEnd, slack)) return "paid";
    if (
      i.status === "past_due" &&
      runs(i.currentPeriodStart, OVERDUE_GRACE_DAYS * DAY_MS)
    ) {
      return "overdue";
    }
  }
  return "ended";
}

/**
 * When the first yearly payment would be taken if they set up payment now, or
 * null for "today". Never before the date they were promised. Stripe needs a
 * trial to have at least two days left, so the last days are rounded up.
 */
export function firstPaymentDate(
  i: InstitutionTerms,
  now = new Date(),
): Date | null {
  if (institutionState(i, now) !== "trial" || !i.trialEndsAt) return null;
  const soonest = new Date(now.getTime() + 2 * DAY_MS + 60 * 60 * 1000);
  return i.trialEndsAt > soonest ? i.trialEndsAt : soonest;
}

/**
 * The notice about a payment that is due now, with the key it is recorded
 * under. Keyed by date, so each year's payment gets its own.
 */
export function institutionPaymentNoticeDue(
  i: InstitutionTerms,
  now = new Date(),
): { kind: "charge" | "failed"; key: string } | null {
  if (!paymentSetUp(i) || (i.paidUntil && i.paidUntil > now)) return null;
  if (i.status === "past_due") {
    return i.currentPeriodStart && institutionState(i, now) === "overdue"
      ? { kind: "failed", key: `failed-${dayKey(i.currentPeriodStart)}` }
      : null;
  }
  if (i.cancelAtPeriodEnd || !i.currentPeriodEnd) return null;
  const daysLeft = (i.currentPeriodEnd.getTime() - now.getTime()) / DAY_MS;
  return daysLeft > 0 && daysLeft <= 14
    ? { kind: "charge", key: `charge-${dayKey(i.currentPeriodEnd)}` }
    : null;
}

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

export type InstitutionReminder = "14-days" | "3-days" | "ended";

/**
 * The reminder an institution should have had by now, or null. Only ever the
 * latest one, so a missed day catches up without sending two at once.
 */
export function institutionReminderDue(
  i: InstitutionTerms,
  now = new Date(),
): InstitutionReminder | null {
  if (!i.trialEndsAt || i.status === "pending" || i.paidUntil) return null;
  // They have a payment date instead: see institutionPaymentNoticeDue.
  if (paymentSetUp(i) && !i.cancelAtPeriodEnd) return null;
  if (i.status === "active" || i.status === "past_due") return null;
  const daysLeft = (i.trialEndsAt.getTime() - now.getTime()) / DAY_MS;
  // Old trials are left alone rather than emailed out of the blue.
  if (daysLeft <= 0) return daysLeft > -14 ? "ended" : null;
  // Cancelled early: nothing is about to end.
  if (i.status !== "trialing") return null;
  if (daysLeft <= 3) return "3-days";
  return daysLeft <= 14 ? "14-days" : null;
}

/** Readers are told once, up to three days before their card is charged. */
export function readerReminderDue(
  s: {
    status: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: Date | null;
  },
  now = new Date(),
): boolean {
  if (s.status !== "trialing" || s.cancelAtPeriodEnd || !s.currentPeriodEnd) {
    return false;
  }
  const left = s.currentPeriodEnd.getTime() - now.getTime();
  return left > 0 && left <= 3 * DAY_MS;
}

/** "24 March 2027", in UK time wherever the server is. */
export function formatDay(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });
}
