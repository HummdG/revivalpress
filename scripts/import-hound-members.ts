/**
 * Imports members of the old Framer site's membership plugin (Hound).
 *
 *   npx tsx scripts/import-hound-members.ts <members.json>           # dry run
 *   npx tsx scripts/import-hound-members.ts <members.json> --apply   # write
 *
 * The JSON comes from the Hound dashboard and holds password hashes, so it
 * must live outside this repository and never be committed.
 *
 * For each member:
 *  - the account is found by email (case-insensitive) or created as a reader.
 *    An existing account keeps its role and name.
 *  - their Hound password hash (bcrypt) is stored unless the account already
 *    has a password. It is upgraded to scrypt the first time they sign in.
 *  - members on Hound's plan that unlocked the LTIMS issue page get
 *    complimentary LTIMS access with no end date (source "hound-import").
 *
 * Safe to run twice: nothing is duplicated.
 */
import { readFileSync } from "node:fs";
import { and, eq, sql } from "drizzle-orm";
import { db, pool, schema } from "./db";

type HoundMember = {
  houndId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  hash: string | null;
  createdAt: string;
  ltims: boolean;
};

const [file] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const apply = process.argv.includes("--apply");
if (!file) {
  console.error("Usage: tsx scripts/import-hound-members.ts <members.json> [--apply]");
  process.exit(1);
}

const members: HoundMember[] = JSON.parse(readFileSync(file, "utf8"));
const BCRYPT = /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/;

class DryRun extends Error {}

async function main() {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const m of members) {
    const email = m.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push(`bad email: ${m.houndId}`);
    if (seen.has(email)) problems.push(`duplicate email: ${m.houndId}`);
    seen.add(email);
    if (m.hash && !BCRYPT.test(m.hash)) problems.push(`unexpected hash format: ${m.houndId}`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    throw new Error(`${problems.length} problem(s) in ${file}; nothing imported.`);
  }

  const count = {
    created: 0,
    existing: 0,
    existingStaff: 0,
    passwordSet: 0,
    passwordKept: 0,
    noPassword: 0,
    granted: 0,
    alreadyGranted: 0,
  };

  await db.transaction(async (tx) => {
    for (const m of members) {
      const email = m.email.trim().toLowerCase();
      const name = [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || null;

      let [user] = await tx
        .select({ id: schema.users.id, role: schema.users.role, name: schema.users.name })
        .from(schema.users)
        .where(sql`lower(${schema.users.email}) = ${email}`)
        .limit(1);
      if (user) {
        count.existing++;
        if (user.role !== "user") count.existingStaff++;
        if (!user.name && name) {
          await tx.update(schema.users).set({ name }).where(eq(schema.users.id, user.id));
        }
      } else {
        [user] = await tx
          .insert(schema.users)
          .values({ email, name, role: "user" })
          .returning({ id: schema.users.id, role: schema.users.role, name: schema.users.name });
        count.created++;
      }

      if (!m.hash) {
        count.noPassword++;
      } else {
        const inserted = await tx
          .insert(schema.passwords)
          .values({ userId: user.id, hash: m.hash, updatedAt: new Date(m.createdAt) })
          .onConflictDoNothing({ target: schema.passwords.userId })
          .returning({ userId: schema.passwords.userId });
        if (inserted.length) count.passwordSet++;
        else count.passwordKept++;
      }

      if (m.ltims) {
        const [existing] = await tx
          .select({ id: schema.accessGrants.id })
          .from(schema.accessGrants)
          .where(
            and(
              eq(schema.accessGrants.userId, user.id),
              eq(schema.accessGrants.source, "hound-import"),
            ),
          )
          .limit(1);
        if (existing) {
          count.alreadyGranted++;
        } else {
          await tx.insert(schema.accessGrants).values({
            userId: user.id,
            tier: "ltims",
            source: "hound-import",
            note: `Hound member since ${m.createdAt.slice(0, 10)}`,
          });
          count.granted++;
        }
      }
    }

    console.log(`${members.length} members in file (${members.filter((m) => m.ltims).length} with LTIMS access)`);
    console.table(count);
    if (!apply) throw new DryRun();
  });
  console.log("Applied.");
}

main()
  .catch((e) => {
    if (e instanceof DryRun) console.log("Dry run: rolled back. Re-run with --apply to write.");
    else {
      console.error(e);
      process.exitCode = 1;
    }
  })
  .finally(() => pool.end());
