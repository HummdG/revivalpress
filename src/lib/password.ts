import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

/** OWASP's recommended scrypt cost. Stored per hash so it can be raised later. */
const COST = { N: 2 ** 17, r: 8, p: 1 };
const KEY_LENGTH = 32;

function derive(
  password: string,
  salt: Buffer,
  { N, r, p }: typeof COST,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      // Node's default maxmem (32MB) is below what this cost needs (128MB).
      { N, r, p, maxmem: 256 * N * r },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return [
    "scrypt",
    COST.N,
    COST.r,
    COST.p,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

/**
 * With no stored hash this still does the full amount of work before
 * answering false, so response time does not reveal which emails have accounts.
 */
export async function verifyPassword(
  password: string,
  stored: string | null | undefined,
): Promise<boolean> {
  // Imported from the old site's membership plugin. Compared as typed (no
  // NFKC), because that is how they were hashed. Replaced with an scrypt
  // hash the first time the person signs in: see needsRehash.
  if (stored && isBcrypt(stored)) return bcrypt.compare(password, stored);
  const [scheme, N, r, p, salt, key] = (stored ?? "").split("$");
  if (scheme !== "scrypt" || !key) {
    await derive(password, randomBytes(16), COST);
    return false;
  }
  const actual = await derive(password, Buffer.from(salt, "base64"), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  const expected = Buffer.from(key, "base64");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const isBcrypt = (stored: string) => /^\$2[aby]\$\d\d\$/.test(stored);

/** True for hashes in an older format, to be replaced after a correct sign-in. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith(`scrypt$${COST.N}$${COST.r}$${COST.p}$`);
}
