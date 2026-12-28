import "server-only";
import { eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "./db/client";
import type { Institution } from "./db/schema";
import { coveringDomains } from "./email-domains";

/** Where institutions' replies and questions go, and where we hear of new ones. */
export const INSTITUTIONS_CONTACT_EMAIL =
  process.env.INSTITUTIONS_CONTACT_EMAIL || "a.a.ghouri@outlook.com";

export type InstitutionMatch = Institution & { domain: string };

/** Every institution whose domain covers this address, most specific first. */
export async function findInstitutionsForEmail(
  email: string,
): Promise<InstitutionMatch[]> {
  const domains = coveringDomains(email);
  if (domains.length === 0) return [];
  const rows = await db
    .select({
      domain: schema.institutionDomains.domain,
      institution: schema.institutions,
    })
    .from(schema.institutionDomains)
    .innerJoin(
      schema.institutions,
      eq(schema.institutionDomains.institutionId, schema.institutions.id),
    )
    .where(inArray(schema.institutionDomains.domain, domains));
  return rows
    .map((r) => ({ ...r.institution, domain: r.domain }))
    .sort((a, b) => domains.indexOf(a.domain) - domains.indexOf(b.domain));
}

/**
 * The institutions a reader belongs to, for deciding access.
 *
 * Only for a confirmed address. Most accounts were imported from the old site
 * and have a password but have never shown that they own their inbox.
 */
export async function getInstitutionsForUser(
  userId: string,
): Promise<InstitutionMatch[]> {
  const { email, confirmed } = await getUserEmail(userId);
  return email && confirmed ? findInstitutionsForEmail(email) : [];
}

/** How many people with a confirmed address at these domains have signed in. */
export async function countReaders(domains: string[]): Promise<number> {
  const rows = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(isNotNull(schema.users.emailVerified));
  return rows.filter((r) =>
    coveringDomains(r.email ?? "").some((d) => domains.includes(d)),
  ).length;
}

export async function getUserEmail(userId: string) {
  const [user] = await db
    .select({
      email: schema.users.email,
      emailVerified: schema.users.emailVerified,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  return {
    email: user?.email?.toLowerCase() ?? null,
    confirmed: Boolean(user?.emailVerified),
  };
}
