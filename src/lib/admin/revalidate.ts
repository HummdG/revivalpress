import "server-only";
import { revalidateTag, revalidatePath } from "next/cache";
import { tags } from "../cache-tags";

/**
 * One function per entity, so no admin action has to improvise which caches
 * an edit affects. Getting this wrong means an edit that never appears.
 *
 * Next 16 requires a second argument to revalidateTag — the single-argument
 * form is a TypeScript error. The two profiles differ in a way that matters:
 *
 *   "max"        stale-while-revalidate. The next visitor sees the OLD page
 *                while the new one builds behind them. Right for typo fixes,
 *                new articles, cover swaps.
 *   { expire: 0 } expires immediately; the next request waits for fresh data.
 *                Right whenever serving stale content would be WRONG —
 *                deleting an article, unpublishing a journal, or tightening
 *                accessLevel from "open" to "subscriber".
 */
export type RevalidateMode = "soft" | "hard";

function bump(tag: string, mode: RevalidateMode) {
  if (mode === "hard") revalidateTag(tag, { expire: 0 });
  else revalidateTag(tag, "max");
}

export function afterSiteChange(mode: RevalidateMode = "soft") {
  bump(tags.site(), mode);
  revalidatePath("/");
  revalidatePath("/books"); // shows the first mission paragraph
}

export function afterJournalChange(slug: string, mode: RevalidateMode = "soft") {
  bump(tags.journals(), mode);
  bump(tags.journal(slug), mode);
  revalidatePath("/journals");
  revalidatePath("/journals/[code]", "page");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
}

export function afterIssueChange(
  journalSlug: string,
  issueId: string,
  mode: RevalidateMode = "soft",
) {
  bump(tags.issues(journalSlug), mode);
  bump(tags.issue(issueId), mode);
  revalidatePath("/journals/[code]/[issueSlug]", "page");
  revalidatePath("/journals/[code]", "page");
  revalidatePath("/"); // homepage shows the latest issue of each journal
  revalidatePath("/sitemap.xml");
}

export function afterArticleChange(
  issueId: string,
  mode: RevalidateMode = "soft",
) {
  bump(tags.articles(issueId), mode);
  bump(tags.issue(issueId), mode);
  revalidatePath("/journals/[code]/[issueSlug]", "page");
  revalidatePath("/journals/[code]", "page"); // current-issue table of contents
  revalidatePath(
    "/journals/[code]/[issueSlug]/[articleSlug]",
    "page",
  );
  revalidatePath("/sitemap.xml"); // lists every article
}

export function afterBookChange(slug: string, mode: RevalidateMode = "soft") {
  bump(tags.books(), mode);
  bump(tags.book(slug), mode);
  revalidatePath("/books");
  revalidatePath("/books/[slug]", "page");
  revalidatePath("/"); // featured book
  revalidatePath("/sitemap.xml");
}

export function afterEditorChange(
  journalSlug: string,
  mode: RevalidateMode = "soft",
) {
  bump(tags.editors(journalSlug), mode);
  revalidatePath("/journals/[code]", "page");
}

export function afterFeaturedEditorChange(mode: RevalidateMode = "soft") {
  bump(tags.featuredEditors(), mode);
  revalidatePath("/books");
  revalidatePath("/");
}

export function afterPrizeChange(mode: RevalidateMode = "soft") {
  bump(tags.prize(), mode);
  revalidatePath("/prize");
  revalidatePath("/");
}

/** Pages whose public URL is not simply /<key>. */
const PAGE_PATHS: Record<string, string> = {
  "journal-guidelines": "/journals/journal-author-guidelines",
};

export function afterPageChange(key: string, mode: RevalidateMode = "soft") {
  bump(tags.page(key), mode);
  revalidatePath(PAGE_PATHS[key] ?? `/${key}`);
}
