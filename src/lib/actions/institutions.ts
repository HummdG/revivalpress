"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db/client";
import type { Institution } from "@/lib/db/schema";
import { emailDomain, isInstitutionDomain } from "@/lib/email-domains";
import { institutionInput } from "@/lib/institution-form";
import { startInstitutionSubscription } from "@/lib/institution-trial";
import { findInstitutionsForEmail, getUserEmail } from "@/lib/institutions";
import { isStripeConfigured } from "@/lib/stripe";

export type InstitutionFormState = { error?: string };

/**
 * Starts an institution's free trial.
 *
 * The domain that gets access comes from the signed-in person's confirmed
 * address and nowhere else. Taken from the form, anyone could open the
 * journals to a domain they have nothing to do with.
 */
export async function startInstitutionTrial(
  _state: InstitutionFormState,
  formData: FormData,
): Promise<InstitutionFormState> {
  const session = await requireUser("/institutions/start");

  const { email, confirmed } = await getUserEmail(session.userId);
  const domain = email && emailDomain(email);
  if (!email || !domain || !confirmed) {
    return { error: "Confirm your work email address first." };
  }
  if (!isInstitutionDomain(domain)) {
    return { error: "Sign in with your institution's email address, not a personal one." };
  }
  if (!isStripeConfigured()) {
    return { error: "Trials can't be started right now. Please try again later." };
  }

  const parsed = institutionInput.safeParse(
    Object.fromEntries(
      Object.keys(institutionInput.shape).map((key) => [
        key,
        String(formData.get(key) ?? ""),
      ]),
    ),
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [existing] = await findInstitutionsForEmail(email);
  let institution: Institution | null;
  if (existing) {
    // Only a sign-up that never reached Stripe can be finished, and only by
    // the person who began it.
    if (
      existing.contactUserId !== session.userId ||
      existing.status !== "pending"
    ) {
      return { error: "Your institution already has access set up. See your account." };
    }
    if (existing.stripeSubscriptionId) redirect("/institutions/start");
    [institution] = await db
      .update(schema.institutions)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(
        and(
          eq(schema.institutions.id, existing.id),
          eq(schema.institutions.status, "pending"),
        ),
      )
      .returning();
  } else {
    institution = await createInstitution(domain, {
      ...parsed.data,
      contactUserId: session.userId,
      contactEmail: email,
    });
  }
  if (!institution) {
    return { error: "Someone at your institution has just signed up. See your account." };
  }

  try {
    await startInstitutionSubscription(institution);
  } catch (err) {
    console.error("Could not start institution trial", institution.id, err);
    return { error: "We couldn't start the trial. Please try again in a moment." };
  }
  redirect("/institutions/start");
}

/** Null if the domain was taken in the meantime; its primary key decides. */
async function createInstitution(
  domain: string,
  values: typeof schema.institutions.$inferInsert,
): Promise<Institution | null> {
  return db.transaction(async (tx) => {
    const [institution] = await tx
      .insert(schema.institutions)
      .values(values)
      .returning();
    const claimed = await tx
      .insert(schema.institutionDomains)
      .values({ domain, institutionId: institution.id })
      .onConflictDoNothing()
      .returning();
    if (claimed.length > 0) return institution;
    await tx
      .delete(schema.institutions)
      .where(eq(schema.institutions.id, institution.id));
    return null;
  });
}
