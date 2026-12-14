import { eq } from "drizzle-orm";
import { db, pool, schema } from "./db";

/**
 * Set a user's role from the command line.
 *
 *   npm run admin:grant -- someone@example.com            # -> admin
 *   npm run admin:grant -- someone@example.com editor     # -> editor
 *   npm run admin:grant -- someone@example.com user       # -> plain reader
 *
 * The user must have signed in at least once — magic-link sign-in is what
 * creates the row. For a first admin on a fresh database it is usually easier
 * to put the address in ADMIN_EMAILS and sign in.
 *
 * Unlike the admin UI this does NOT refuse to demote the last admin: it is the
 * escape hatch for when nobody can get into /admin at all.
 */
const ROLES = ["user", "editor", "admin"] as const;
type Role = (typeof ROLES)[number];

async function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const email = args[0]?.trim().toLowerCase();
  const requested = (args[1] ?? "admin").trim().toLowerCase();

  if (!email) {
    console.error("Usage: npm run admin:grant -- <email> [user|editor|admin]");
    process.exit(1);
  }
  if (!ROLES.includes(requested as Role)) {
    console.error(`Unknown role "${requested}". Expected one of: ${ROLES.join(", ")}`);
    process.exit(1);
  }
  const role = requested as Role;

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
    })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (!user) {
    console.error(
      `No user with email "${email}". They need to sign in once first — ` +
        `magic-link sign-in is what creates the account.`,
    );
    process.exit(1);
  }

  if (user.role === role) {
    console.log(`No change: ${email} is already "${role}".`);
    return;
  }

  await db
    .update(schema.users)
    .set({ role })
    .where(eq(schema.users.id, user.id));

  console.log(`${email}: "${user.role}" -> "${role}".`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
