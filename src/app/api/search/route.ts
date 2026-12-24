import type { NextRequest } from "next/server";
import { getSearchCorpus } from "@/lib/search/corpus";
import { search } from "@/lib/search/query";
import type { SearchKind, SuggestionGroup } from "@/lib/search/types";

/**
 * Suggestions for the header's search box, as the reader types. Public and
 * read-only: it returns the same metadata the /search page shows anyone,
 * whether or not they are signed in. Filters belong to the full page.
 *
 * Grouped by kind, with a cap on each, so the many articles cannot crowd
 * out a matching journal, book, issue or editor. Groups come in the order
 * of their best match.
 */
const MAX_TOTAL = 10;
const MAX_PER_KIND: Record<SearchKind, number> = {
  article: 4,
  issue: 2,
  journal: 2,
  book: 2,
  prize: 2,
  editor: 2,
};

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  if (q.length < 2) return json({ groups: [], total: 0 });

  const corpus = await getSearchCorpus();
  const { results, total, facets } = search(corpus, q, { kinds: [] });

  const groups = new Map<SearchKind, SuggestionGroup>();
  for (const { record: r } of results) {
    let g = groups.get(r.kind);
    if (!g) {
      g = { kind: r.kind, total: facets.kinds[r.kind] ?? 0, items: [] };
      groups.set(r.kind, g);
    }
    if (g.items.length >= MAX_PER_KIND[r.kind]) continue;
    g.items.push({
      kind: r.kind,
      title: r.title,
      where: r.where,
      href: r.href,
      locked: r.access === "subscriber",
    });
  }
  // Too many in all: shorten the longest group, never below two, so every
  // kind that matched keeps its place.
  const all = [...groups.values()];
  let count = all.reduce((n, g) => n + g.items.length, 0);
  while (count > MAX_TOTAL) {
    const longest = all.reduce((a, b) => (b.items.length > a.items.length ? b : a));
    if (longest.items.length <= 2) break;
    longest.items.pop();
    count--;
  }
  return json({ groups: all, total });
}

function json(body: unknown) {
  return Response.json(body, {
    // The browser may reuse an answer briefly (typing back over a word);
    // no shared cache, so a deleted article leaves suggestions as soon as
    // the corpus is rebuilt.
    headers: { "Cache-Control": "private, max-age=30" },
  });
}
