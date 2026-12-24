import "server-only";
import { headers } from "next/headers";
import { ipInRanges, parseRange, type IpRange } from "./ip-range";

/**
 * Abstracting and indexing services that read our full text by IP address.
 *
 * Elsevier (Scopus) indexes from the full text but shows only metadata, and
 * asked us to whitelist its crawler's IP ranges rather than give it a login
 * (permission request PR-00039719). Requests from these ranges read gated
 * articles and PDFs of the listed journals as if they had subscribed.
 *
 * This is a READ bypass only, like staff access. It must never guard a write.
 *
 * Each entry is scoped to the journals that service has actually accepted:
 * Scopus accepted LTIMS only, so IILGA stays gated to it until it is accepted
 * too. Add the journal's slug here when that happens.
 *
 * Ranges come from Elsevier's CP_IP_Ranges.pdf. When Elsevier sends a new
 * list, replace the ranges wholesale rather than appending, so withdrawn
 * ranges stop working.
 */
type Indexer = {
  name: string;
  journals: readonly string[];
  ranges: readonly string[];
};

const INDEXERS: readonly Indexer[] = [
  {
    name: "Elsevier (Scopus)",
    journals: ["legal-transformation-in-muslim-societies"],
    ranges: [
      // TODO: fill in from CP_IP_Ranges.pdf. Empty means nobody gets in.
    ],
  },
];

type ParsedIndexer = { name: string; journals: Set<string>; ranges: IpRange[] };

let parsed: ParsedIndexer[] | undefined;

function parsedIndexers(): ParsedIndexer[] {
  if (parsed) return parsed;
  parsed = INDEXERS.map((ix) => {
    const ranges: IpRange[] = [];
    for (const raw of ix.ranges) {
      const r = parseRange(raw);
      // A typo must not take the article pages down, and must not widen
      // access either: skip it loudly.
      if (r) ranges.push(r);
      else console.error(`[indexers] ignoring malformed range for ${ix.name}: ${raw}`);
    }
    return { name: ix.name, journals: new Set(ix.journals), ranges };
  });
  return parsed;
}

/**
 * The client's address as Vercel's edge saw it.
 *
 * Only trusted on Vercel, which sets these headers itself and overwrites
 * whatever the client sent. Anywhere else (local dev, `next start` behind an
 * unknown proxy) they are client-controlled, so we fail closed and return
 * null: a forged X-Forwarded-For must never open the paywall.
 */
async function trustedClientIp(): Promise<string | null> {
  if (!process.env.VERCEL) return null;
  const h = await headers();
  return (
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    null
  );
}

/** The indexer this request comes from, if it may read this journal. */
export async function indexerForJournal(
  journalSlug: string,
): Promise<string | null> {
  const indexers = parsedIndexers().filter(
    (ix) => ix.journals.has(journalSlug) && ix.ranges.length > 0,
  );
  if (indexers.length === 0) return null;

  const ip = await trustedClientIp();
  if (!ip) return null;

  return indexers.find((ix) => ipInRanges(ip, ix.ranges))?.name ?? null;
}
