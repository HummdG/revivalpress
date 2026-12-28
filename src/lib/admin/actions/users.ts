"use server";

import { revalidatePath } from "next/cache";
import { eq, and, ne, isNull, gt, or } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { addReaderAccount } from "@/lib/readers";
import { isRole } from "@/lib/roles";
import type { SubscriptionTier, UserRole } from "@/lib/db/schema";

/**
 * Sets a user's role: reader, editor, or admin.
 *
 * Guards against stranding the site with no admin, which would be recoverable
 * only by editing the database directly or redeploying with ADMIN_EMAILS set.
 */
export async function setUserRole(userId: string, role: UserRole) {
  const session = await requireAdmin();

  if (!isRole(role)) throw new Error(`Unknown role: ${role}`);

  const [target] = await db
    .select({ id: schema.users.id, role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (!target) throw new Error("Unknown user.");
  if (target.role === role) return;

  // Demoting an admin — including to editor — needs another admin to remain.
  if (target.role === "admin" && role !== "admin") {
    if (userId === session.userId) {
      throw new Error(
        "You cannot remove your own admin access. Ask another admin to do it.",
      );
    }
    const [other] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.role, "admin"), ne(schema.users.id, userId)))
      .limit(1);
    if (!other) {
      throw new Error(
        "This is the only admin account. Promote someone else first, or the " +
          "site will have no way back into /admin.",
      );
    }
  }

  await db
    .update(schema.users)
    .set({ role })
    .where(eq(schema.users.id, userId));

  revalidatePath("/admin/users");
}

export type AddReaderState = { error?: string; done?: string };

/**
 * Lets someone read both journals on the site, without PDFs, and emails them
 * how to sign in. Adding someone again before they have chosen a password
 * sends them a new one-time password.
 */
export async function addReader(
  _state: AddReaderState,
  formData: FormData,
): Promise<AddReaderState> {
  const session = await requireAdmin();
  const result = await addReaderAccount(
    String(formData.get("email") ?? ""),
    session.email,
  );
  revalidatePath("/admin/users");
  return result;
}

const TIERS: SubscriptionTier[] = ["ltims", "iilga", "all"];

/** Gives a reader complimentary access to a journal, with no end date. */
export async function grantAccess(userId: string, tier: SubscriptionTier) {
  await requireAdmin();
  if (!TIERS.includes(tier)) throw new Error(`Unknown tier: ${tier}`);
  const [target] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (!target) throw new Error("Unknown user.");
  await db
    .insert(schema.accessGrants)
    .values({ userId, tier, source: "admin" });
  revalidatePath("/admin/users");
}

/**
 * Ends a reader's complimentary access now. The row is kept, with endsAt set,
 * so there is a record of what they had.
 */
export async function endAccess(userId: string, tier: SubscriptionTier) {
  await requireAdmin();
  const now = new Date();
  await db
    .update(schema.accessGrants)
    .set({ endsAt: now })
    .where(
      and(
        eq(schema.accessGrants.userId, userId),
        eq(schema.accessGrants.tier, tier),
        or(isNull(schema.accessGrants.endsAt), gt(schema.accessGrants.endsAt, now)),
      ),
    );
  revalidatePath("/admin/users");
}
