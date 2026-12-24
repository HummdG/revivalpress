/**
 * CIDR matching for IPv4 and IPv6, with no dependencies.
 *
 * Addresses are compared as BigInts in a single 128-bit space: IPv4 addresses
 * and ranges are mapped to ::ffff:a.b.c.d, so an IPv4 client that reaches us
 * as an IPv4-mapped IPv6 address still matches an IPv4 range.
 *
 * Kept free of `server-only` so it can be exercised from a plain tsx script.
 */

export type IpRange = { base: bigint; mask: bigint; source: string };

const V4_MAPPED_PREFIX = BigInt(0xffff) << BigInt(32);
const ALL_ONES = (BigInt(1) << BigInt(128)) - BigInt(1);

function parseV4(s: string): bigint | null {
  const parts = s.split(".");
  if (parts.length !== 4) return null;
  let n = BigInt(0);
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = (n << BigInt(8)) | BigInt(v);
  }
  return n;
}

function parseV6(input: string): bigint | null {
  let s = input;
  // Zone ids (fe80::1%eth0) never reach us from a proxy, but don't choke on one.
  const zone = s.indexOf("%");
  if (zone !== -1) s = s.slice(0, zone);

  // A trailing dotted quad (::ffff:1.2.3.4) becomes two hextets.
  const lastColon = s.lastIndexOf(":");
  if (s.includes(".", lastColon)) {
    const v4 = parseV4(s.slice(lastColon + 1));
    if (v4 === null) return null;
    s = `${s.slice(0, lastColon + 1)}${(v4 >> BigInt(16)).toString(16)}:${(v4 & BigInt(0xffff)).toString(16)}`;
  }

  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;

  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  let n = BigInt(0);
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) return null;
    n = (n << BigInt(16)) | BigInt(parseInt(g, 16));
  }
  return n;
}

/** Parses an address into the shared 128-bit space, or null if malformed. */
export function parseIp(raw: string): bigint | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.includes(":")) return parseV6(s);
  const v4 = parseV4(s);
  return v4 === null ? null : V4_MAPPED_PREFIX | v4;
}

/**
 * Parses "1.2.3.0/24", "2001:db8::/32", or a bare address (a /32 or /128).
 * Returns null for anything malformed rather than guessing.
 */
export function parseRange(raw: string): IpRange | null {
  const source = raw.trim();
  const [addr, prefixText, extra] = source.split("/");
  if (extra !== undefined || !addr) return null;

  const isV6 = addr.includes(":");
  const width = isV6 ? 128 : 32;
  let prefix = width;
  if (prefixText !== undefined) {
    if (!/^\d{1,3}$/.test(prefixText)) return null;
    prefix = Number(prefixText);
    if (prefix > width) return null;
  }

  const base = parseIp(addr);
  if (base === null) return null;

  // IPv4 ranges live in the low 32 bits of the mapped space.
  const bits = isV6 ? prefix : 96 + prefix;
  const mask = bits === 0 ? BigInt(0) : (ALL_ONES << BigInt(128 - bits)) & ALL_ONES;
  return { base: base & mask, mask, source };
}

export function ipInRanges(ip: string, ranges: readonly IpRange[]): boolean {
  const n = parseIp(ip);
  if (n === null) return false;
  return ranges.some((r) => (n & r.mask) === r.base);
}
