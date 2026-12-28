import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireUser, verifySession } from "./dal";
import { db, schema } from "./db/client";
import type { Institution } from "./db/schema";
import { coveringDomains } from "./email-domains";
import { getUserEmail } from "./institutions";

/**
 * Who may manage an institution. Not a `role` on the user: it opens one
 * institution's dashboard and nothing else, and never /admin.
 *
 * It takes a confirmed address that is on the institution's list and still at
 * one of its domains, so taking a domain away also takes away its
 * administrators.
 */

export const ADMIN_SIGN_IN = "/institutions/sign-in";
export const DASHBOARD = "/institutions/dashboard";

/** How long one emailed link opens the dashboard for. */
const FRESH_MS = 12 * 60 * 60 * 1000;

export type ManagedInstitution = {
  institution: Institution;
  domains: string[];
  /** The signed-in administrator, lowercase. */
  email: string;
  userId: string;
};

/** The institution this person manages, or null. */
export const getManagedInstitution = cache(
  async (): Promise<ManagedInstitution | null> => {
    const session = await verifySession();
    if (!session) return null;
    const { email, confirmed } = await getUserEmail(session.userId);
    if (!email || !confirmed) return null;
    const rows = await db
      .select({ institution: schema.institutions })
      .from(schema.institutionAdmins)
      .innerJoin(
        schema.institutions,
        eq(schema.institutionAdmins.institutionId, schema.institutions.id),
      )
      .where(eq(schema.institutionAdmins.email, email))
      .orderBy(asc(schema.institutions.createdAt));
    const covering = coveringDomains(email);
    for (const { institution } of rows) {
      const domains = await getInstitutionDomains(institution.id);
      if (domains.some((d) => covering.includes(d))) {
        return { institution, domains, email, userId: session.userId };
      }
    }
    return null;
  },
);

async function usedLinkRecently(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ at: schema.users.emailVerified })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  return Date.now() - (row?.at?.getTime() ?? 0) < FRESH_MS;
}

/**
 * For the dashboard and every action on it. Being signed in is not enough:
 * a session lasts 30 days, and this page controls a large payment, so it asks
 * for a recent emailed link. Null if they manage no institution.
 */
export async function openDashboard(): Promise<ManagedInstitution | null> {
  const session = await verifySession();
  if (!session || !(await usedLinkRecently(session.userId))) {
    redirect(ADMIN_SIGN_IN);
  }
  return getManagedInstitution();
}

/** Whether the sign-in page can be skipped. Decides nothing else. */
export async function canOpenDashboard(): Promise<boolean> {
  const session = await verifySession();
  return (
    session !== null &&
    (await usedLinkRecently(session.userId)) &&
    (await getManagedInstitution()) !== null
  );
}

/** The same check for Server Actions, which must have an institution. */
export async function requireInstitutionAdmin(): Promise<ManagedInstitution> {
  const managed = await openDashboard();
  if (!managed) redirect(DASHBOARD);
  return managed;
}

/** Straight after sign-up, when they have just confirmed their address. */
export async function requireManagedInstitution(returnTo: string) {
  await requireUser(returnTo);
  const managed = await getManagedInstitution();
  if (!managed) redirect("/institutions/start");
  return managed;
}

export async function getInstitutionDomains(id: string): Promise<string[]> {
  const rows = await db
    .select({ domain: schema.institutionDomains.domain })
    .from(schema.institutionDomains)
    .where(eq(schema.institutionDomains.institutionId, id))
    .orderBy(asc(schema.institutionDomains.domain));
  return rows.map((r) => r.domain);
}

export async function listInstitutionAdmins(id: string) {
  return db
    .select({
      email: schema.institutionAdmins.email,
      createdAt: schema.institutionAdmins.createdAt,
    })
    .from(schema.institutionAdmins)
    .where(eq(schema.institutionAdmins.institutionId, id))
    .orderBy(asc(schema.institutionAdmins.createdAt), asc(schema.institutionAdmins.email));
}

export const MAX_ADMINS = 10;

/** Returns what went wrong, or null. Does not decide who may do this. */
export async function addInstitutionAdmin(
  institutionId: string,
  address: string,
  addedBy: string | null,
): Promise<string | null> {
  const email = address.trim().toLowerCase();
  const domains = await getInstitutionDomains(institutionId);
  if (
    email.length > 254 ||
    !/^[^\s@,;<>"]+@[^\s@]+$/.test(email) ||
    !coveringDomains(email).some((d) => domains.includes(d))
  ) {
    return `Enter an address at ${domains.map((d) => `@${d}`).join(" or ")}.`;
  }
  const current = await listInstitutionAdmins(institutionId);
  if (current.some((a) => a.email === email)) {
    return "They are already an administrator.";
  }
  if (current.length >= MAX_ADMINS) {
    return `An institution can have up to ${MAX_ADMINS} administrators.`;
  }
  const added = await db
    .insert(schema.institutionAdmins)
    .values({ institutionId, email, addedBy })
    .onConflictDoNothing()
    .returning();
  return added.length ? null : "They are already an administrator.";
}
