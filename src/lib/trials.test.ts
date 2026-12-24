import assert from "node:assert/strict";
import { test } from "node:test";
import {
  coveringDomains,
  emailDomain,
  isInstitutionDomain,
} from "./email-domains";
import {
  bestEntitlement,
  institutionReminderDue,
  institutionState,
  institutionTrialEnd,
  readerReminderDue,
} from "./trials";

const now = new Date("2027-01-10T12:00:00Z");
const inDays = (n: number) => new Date(now.getTime() + n * 86_400_000);

test("an address is covered by its domain and the domain's parents", () => {
  assert.deepEqual(coveringDomains("A@Student.SOAS.ac.uk"), [
    "student.soas.ac.uk",
    "soas.ac.uk",
  ]);
  assert.deepEqual(coveringDomains("a@harvard.edu"), ["harvard.edu"]);
});

test("lookalike domains are not covered", () => {
  assert.ok(!coveringDomains("a@notsoas.ac.uk").includes("soas.ac.uk"));
  assert.ok(!coveringDomains("a@soas.ac.uk.evil.com").includes("soas.ac.uk"));
  assert.equal(emailDomain('"x@soas.ac.uk"@evil.com'), "evil.com");
});

test("personal and shared domains never stand for an institution", () => {
  for (const d of ["gmail.com", "yahoo.co.uk", "hotmail.fr", "ac.uk", "edu.pk", "uk", ""]) {
    assert.equal(isInstitutionDomain(d), false, d);
  }
  for (const d of ["soas.ac.uk", "iiu.edu.pk", "live.org.uk", "ox.ac.uk"]) {
    assert.equal(isInstitutionDomain(d), true, d);
  }
});

test("an entitlement with downloads wins over a trial", () => {
  const trial = { via: "trial", canDownload: false } as const;
  const bought = { via: "purchase", canDownload: true } as const;
  assert.equal(bestEntitlement([trial, bought]), bought);
  assert.equal(bestEntitlement([trial]), trial);
  assert.equal(bestEntitlement([]), undefined);
});

test("three calendar months, without spilling into the next one", () => {
  const end = (d: string) => institutionTrialEnd(new Date(d)).toISOString();
  assert.equal(end("2026-12-24T10:00:00Z"), "2027-03-24T10:00:00.000Z");
  assert.equal(end("2026-11-30T10:00:00Z"), "2027-02-28T10:00:00.000Z");
});

test("institution state", () => {
  const i = { status: "trialing", trialEndsAt: inDays(1), paidUntil: null } as const;
  assert.equal(institutionState(i, now), "trial");
  assert.equal(institutionState({ ...i, trialEndsAt: inDays(-1) }, now), "ended");
  assert.equal(institutionState({ ...i, status: "canceled" }, now), "ended");
  assert.equal(institutionState({ ...i, status: "pending" }, now), "starting");
  assert.equal(
    institutionState({ ...i, status: "canceled", paidUntil: inDays(9) }, now),
    "paid",
  );
});

test("institution reminders", () => {
  const due = (days: number, extra = {}) =>
    institutionReminderDue(
      { status: "trialing", trialEndsAt: inDays(days), paidUntil: null, ...extra },
      now,
    );
  assert.equal(due(20), null);
  assert.equal(due(14), "14-days");
  assert.equal(due(2.5), "3-days");
  assert.equal(due(-0.5), "ended");
  assert.equal(due(-0.5, { status: "canceled" }), "ended");
  assert.equal(due(-60), null);
  assert.equal(due(2, { status: "canceled" }), null);
  assert.equal(due(2, { paidUntil: inDays(300) }), null);
});

test("reader reminder", () => {
  const s = { status: "trialing", cancelAtPeriodEnd: false, currentPeriodEnd: inDays(2) };
  assert.equal(readerReminderDue(s, now), true);
  assert.equal(readerReminderDue({ ...s, currentPeriodEnd: inDays(5) }, now), false);
  assert.equal(readerReminderDue({ ...s, cancelAtPeriodEnd: true }, now), false);
  assert.equal(readerReminderDue({ ...s, status: "active" }, now), false);
});
