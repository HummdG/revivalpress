import "server-only";
import { notFound, permanentRedirect } from "next/navigation";
import { getJournal, getJournalByCode, type Journal } from "./content";
import { journalPath } from "./urls";

/**
 * The journal for the first segment of a public URL. That segment is the
 * journal's urlCode; the old full slug (/journals/legal-transformation-...)
 * is answered with a permanent redirect to the same page under the code, so
 * links from before the change keep working. `rest` is the path after the
 * journal segment, kept across the redirect.
 */
export async function requireJournal(code: string, rest = ""): Promise<Journal> {
  const journal = await getJournalByCode(code);
  if (journal) return journal;
  const byOldSlug = await getJournal(code);
  if (byOldSlug) permanentRedirect(`${journalPath(byOldSlug.code)}${rest}`);
  notFound();
}
