"use server";

import { revalidatePath } from "next/cache";
import { eq, and, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { isRole } from "@/lib/roles";
import type { UserRole } from "@/lib/db/schema";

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
