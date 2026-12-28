"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db/client";
import type { Institution } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/email/layout";
import { institutionGuideEmail } from "@/lib/email/trials";
import { emailDomain, isInstitutionDomain } from "@/lib/email-domains";
import {
  DASHBOARD,
  addInstitutionAdmin,
  requireInstitutionAdmin,
} from "@/lib/institution-admins";
import { institutionInput } from "@/lib/institution-form";
import {
  AlreadySetUpError,
  startInstitutionCheckout,
} from "@/lib/institution-trial";
import { findInstitutionsForEmail, getUserEmail } from "@/lib/institutions";
import { isStripeConfigured, stripe } from "@/lib/stripe";
import { institutionState, paymentSetUp } from "@/lib/trials";

export type InstitutionFormState = { error?: string; done?: string };

const STRIPE_DOWN =
  "We couldn't open the payment page. Please try again in a moment.";

/**
 * Signs an institution up and sends its administrator to Stripe for a card.
 * Access opens when Stripe's webhook confirms it, not here.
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
  if (formData.get("agree") !== "on") {
    return { error: "Tick the box to agree to the yearly payment." };
  }

  const values = {
    ...parsed.data,
    contactUserId: session.userId,
    contactEmail: email,
  };
  const [existing] = await findInstitutionsForEmail(email);
  // Someone who left before entering a card must not block their colleagues,
  // so anyone at the institution can finish what was begun.
  const institution = existing
    ? await takeOverUnfinished(existing.id, values)
    : await createInstitution(domain, values);
  if (!institution) {
    return { error: "Your institution already has access set up. See your account." };
  }

  let url: string;
  try {
    url = await startInstitutionCheckout(institution, {
      success: "/institutions/welcome",
      cancel: "/institutions/start",
    });
  } catch (err) {
    if (!(err instanceof AlreadySetUpError)) {
      console.error("Could not start institution trial", institution.id, err);
      return { error: STRIPE_DOWN };
    }
    url = "/institutions/welcome";
  }
  redirect(url);
}

type NewInstitution = typeof schema.institutions.$inferInsert & {
  contactEmail: string;
};

/** Null if the domain was taken in the meantime; its primary key decides. */
async function createInstitution(
  domain: string,
  values: NewInstitution,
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
    if (claimed.length > 0) {
      await tx
        .insert(schema.institutionAdmins)
        .values({ institutionId: institution.id, email: values.contactEmail });
      return institution;
    }
    await tx
      .delete(schema.institutions)
      .where(eq(schema.institutions.id, institution.id));
    return null;
  });
}

/** Null once Stripe has confirmed it, or an admin has ended it. */
async function takeOverUnfinished(
  id: string,
  values: NewInstitution,
): Promise<Institution | null> {
  return db.transaction(async (tx) => {
    const [institution] = await tx
      .update(schema.institutions)
      .set({ ...values, updatedAt: new Date() })
      .where(
        and(
          eq(schema.institutions.id, id),
          eq(schema.institutions.status, "pending"),
          isNull(schema.institutions.stripeSubscriptionId),
        ),
      )
      .returning();
    if (!institution) return null;
    await tx
      .delete(schema.institutionAdmins)
      .where(eq(schema.institutionAdmins.institutionId, id));
    await tx
      .insert(schema.institutionAdmins)
      .values({ institutionId: id, email: values.contactEmail });
    return institution;
  });
}

/** From the dashboard, for a trial without a card or one that has ended. */
export async function setUpInstitutionPayment(): Promise<InstitutionFormState> {
  const { institution } = await requireInstitutionAdmin();
  if (paymentSetUp(institution) || institutionState(institution) === "paid") {
    return { error: "Payment is already set up." };
  }
  if (!isStripeConfigured()) return { error: STRIPE_DOWN };
  let url: string;
  try {
    url = await startInstitutionCheckout(institution, {
      success: `${DASHBOARD}?payment=done`,
      cancel: DASHBOARD,
    });
  } catch (err) {
    if (!(err instanceof AlreadySetUpError)) {
      console.error("Could not start institution payment", institution.id, err);
      return { error: STRIPE_DOWN };
    }
    url = `${DASHBOARD}?payment=done`;
  }
  redirect(url);
}

/** Stripe's own pages for changing the card, receipts and cancelling. */
export async function openInstitutionBilling(
  _state: InstitutionFormState,
  formData: FormData,
): Promise<InstitutionFormState> {
  const { institution: i } = await requireInstitutionAdmin();
  const customer = i.stripeCustomerId;
  const subscription = i.stripeSubscriptionId;
  if (!customer || !subscription) return { error: "There is no payment set up yet." };

  const to = formData.get("to");
  let url: string;
  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer,
      return_url: `${SITE_URL}${DASHBOARD}`,
      ...(to === "card"
        ? { flow_data: { type: "payment_method_update" as const } }
        : to === "cancel" && paymentSetUp(i) && !i.cancelAtPeriodEnd
          ? {
              flow_data: {
                type: "subscription_cancel" as const,
                subscription_cancel: { subscription },
              },
            }
          : {}),
    });
    url = portal.url;
  } catch (err) {
    console.error("Could not open institution billing", i.id, err);
    return { error: "We couldn't open that page. Please try again in a moment." };
  }
  redirect(url);
}

export async function addAdministrator(
  _state: InstitutionFormState,
  formData: FormData,
): Promise<InstitutionFormState> {
  const { institution, domains, email: by } = await requireInstitutionAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const problem = await addInstitutionAdmin(institution.id, email, by);
  if (problem) return { error: problem };
  revalidatePath(DASHBOARD);
  try {
    await sendEmail(
      email,
      institutionGuideEmail(institution, domains),
      `institution-admin-${institution.id}-${email}-${Date.now()}`,
    );
  } catch (err) {
    console.error("Could not email new administrator", institution.id, err);
    return {
      done: `${email} is now an administrator, but we couldn't email them. Ask them to use the administrator sign-in page.`,
    };
  }
  return { done: `${email} is now an administrator. We've emailed them the instructions.` };
}

/** Never yourself, so there is always at least one left. */
export async function removeAdministrator(email: string) {
  const { institution, email: self } = await requireInstitutionAdmin();
  if (typeof email !== "string" || email === self) return;
  await db
    .delete(schema.institutionAdmins)
    .where(
      and(
        eq(schema.institutionAdmins.institutionId, institution.id),
        eq(schema.institutionAdmins.email, email),
      ),
    );
  revalidatePath(DASHBOARD);
}
