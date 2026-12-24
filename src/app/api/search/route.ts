import type { NextRequest } from "next/server";
import { getSearchCorpus } from "@/lib/search/corpus";
import { search } from "@/lib/search/query";
import type { SearchSuggestion } from "@/lib/search/types";

/**
 * Suggestions for the header's search box, as the reader types. Public and
 * read-only: it returns the same metadata the /search page shows anyone,
 * whether or not they are signed in. Filters belong to the full page.
 */
const LIMIT = 6;

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  if (q.length < 2) return json({ results: [], total: 0 });

  const corpus = await getSearchCorpus();
  const { results, total } = search(corpus, q, { kinds: [] });
  const suggestions: SearchSuggestion[] = results.slice(0, LIMIT).map(({ record: r }) => ({
    kind: r.kind,
    title: r.title,
    where: r.where,
    href: r.href,
    locked: r.access === "subscriber",
  }));
  return json({ results: suggestions, total });
}

function json(body: unknown) {
  return Response.json(body, {
    // The browser may reuse an answer briefly (typing back over a word);
    // no shared cache, so a deleted article leaves suggestions as soon as
    // the corpus is rebuilt.
    headers: { "Cache-Control": "private, max-age=30" },
  });
}
