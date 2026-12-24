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
  via: "subscription" | "trial" | "institution" | "purchase";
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
};

export type InstitutionState = "starting" | "trial" | "paid" | "ended";

export function institutionState(
  i: InstitutionTerms,
  now = new Date(),
): InstitutionState {
  if (i.paidUntil && i.paidUntil > now) return "paid";
  if (i.status === "pending") return "starting";
  if (i.status === "trialing" && i.trialEndsAt && i.trialEndsAt > now) {
    return "trial";
  }
  return "ended";
}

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
