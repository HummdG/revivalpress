"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/dal";
import { db, schema } from "@/lib/db/client";
import type { SubscriptionTier } from "@/lib/db/schema";
import { str } from "@/lib/admin/form";
import { claimTrialEmail } from "@/lib/email/send";
import { isInstitutionDomain } from "@/lib/email-domains";
import { isStripeMissing } from "@/lib/institution-trial";
import { stripe } from "@/lib/stripe";

const PATH = "/admin/institutions";
const TIERS: SubscriptionTier[] = ["all", "ltims", "iilga"];

async function getInstitution(id: string) {
  const [row] = await db
    .select()
    .from(schema.institutions)
    .where(eq(schema.institutions.id, id))
    .limit(1);
  if (!row) throw new Error("Unknown institution.");
  return row;
}

/** Closes a trial now. Stripe first, or its next event would reopen it. */
export async function endInstitutionTrial(id: string) {
  const session = await requireAdmin();
  const institution = await getInstitution(id);
  const subscriptionId = institution.stripeSubscriptionId;
  if (subscriptionId) {
    // An admin ended it, so the "your trial has ended" email would be odd.
    await claimTrialEmail(subscriptionId, "ended");
    try {
      await stripe.subscriptions.cancel(subscriptionId);
    } catch (err) {
      // Already over in Stripe.
      if (!isStripeMissing(err)) throw err;
    }
  }
  await db
    .update(schema.institutions)
    .set({
      status: "canceled",
      updatedAt: new Date(),
      updatedBy: session.email,
    })
    .where(eq(schema.institutions.id, id));
  revalidatePath(PATH);
}

/** Records what was agreed and invoiced. An empty date ends paid access. */
export async function setInstitutionPaidAccess(id: string, formData: FormData) {
  const session = await requireAdmin();
  const tier = TIERS.find((t) => t === formData.get("tier"));
  if (!tier) throw new Error("Choose which journals are included.");
  const day = str(formData.get("paidUntil"));
  // To the end of the chosen day.
  const paidUntil = day ? new Date(`${day}T23:59:59Z`) : null;
  if (paidUntil && Number.isNaN(paidUntil.getTime())) {
    throw new Error("Enter a valid date.");
  }
  await db
    .update(schema.institutions)
    .set({
      paidUntil,
      tier,
      updatedAt: new Date(),
      updatedBy: session.email,
    })
    .where(eq(schema.institutions.id, id));
  revalidatePath(PATH);
}

export async function addInstitutionDomain(id: string, formData: FormData) {
  await requireAdmin();
  const domain = (str(formData.get("domain")) ?? "")
    .toLowerCase()
    .replace(/^@/, "");
  if (!isInstitutionDomain(domain)) {
    throw new Error(
      `"${domain}" can't be used. Enter one institution's own domain, such as soas.ac.uk.`,
    );
  }
  await getInstitution(id);
  const added = await db
    .insert(schema.institutionDomains)
    .values({ domain, institutionId: id })
    .onConflictDoNothing()
    .returning();
  if (added.length === 0) {
    throw new Error(`${domain} already belongs to an institution.`);
  }
  revalidatePath(PATH);
}

export async function removeInstitutionDomain(id: string, domain: string) {
  await requireAdmin();
  await db
    .delete(schema.institutionDomains)
    .where(
      and(
        eq(schema.institutionDomains.institutionId, id),
        eq(schema.institutionDomains.domain, domain),
      ),
    );
  revalidatePath(PATH);
}
