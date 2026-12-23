import { eq } from "drizzle-orm";
import { db, pool, schema } from "./db";

import { journals } from "../src/content/journals";
import { issues, issueSlug } from "../src/content/issues";
import { articles } from "../src/content/articles";
import { books } from "../src/content/books";

/**
 * Builds the complete set of public URLs twice — once from the TypeScript
 * content modules, once from Postgres — and diffs them.
 *
 *   npm run db:verify-urls
 *
 * This is the gate on Stage 5 (switching the pages to read from the DB). Article
 * slugs are derived from titles at import time and are live URLs; if the seed
 * drifted by even one character this catches it before anything ships.
 * Exits non-zero on any difference, except for issues and books added later
 * through /admin, which src/content never knew about. Those are only listed.
 *
 * Since the short URLs (src/lib/urls.ts) these are the ORIGINAL addresses,
 * /journals/<slug>/issues/<issue>/articles/<slug>. Pages are now served at
 * /journals/<code>/<issue>/<short-slug>, and the originals redirect there:
 * an article's original slug is the first of its previousSlugs, or its
 * current slug if it never moved. So a match here means every address from
 * the import still leads to its article.
 */

function urlsFromContent(): string[] {
  const out: string[] = [];
  for (const j of journals) out.push(`/journals/${j.slug}`);
  for (const i of issues) {
    out.push(`/journals/${i.journalSlug}/issues/${issueSlug(i)}`);
  }
  const issueById = new Map(issues.map((i) => [i.id, i]));
  for (const a of articles) {
    const i = issueById.get(a.issueId);
    if (!i) throw new Error(`Article ${a.id} references unknown issue ${a.issueId}`);
    out.push(
      `/journals/${i.journalSlug}/issues/${issueSlug(i)}/articles/${a.slug}`,
    );
  }
  for (const b of books) out.push(`/books/${b.slug}`);
  return out.sort();
}

async function urlsFromDatabase(): Promise<string[]> {
  const out: string[] = [];

  const journalRows = await db.select().from(schema.journals);
  for (const j of journalRows) out.push(`/journals/${j.slug}`);

  const issueRows = await db.select().from(schema.issues);
  for (const i of issueRows) {
    out.push(`/journals/${i.journalSlug}/issues/${i.slug}`);
  }

  const issueById = new Map(issueRows.map((i) => [i.id, i]));
  const articleRows = await db.select().from(schema.articles);
  for (const a of articleRows) {
    const i = issueById.get(a.issueId);
    if (!i) throw new Error(`Article ${a.id} references unknown issue ${a.issueId}`);
    const original = a.previousSlugs[0] ?? a.slug;
    out.push(
      `/journals/${i.journalSlug}/issues/${i.slug}/articles/${original}`,
    );
  }

  const bookRows = await db.select().from(schema.books);
  for (const b of bookRows) out.push(`/books/${b.slug}`);

  return out.sort();
}

/** Also checks the prize page's article link, which is a real FK now. */
async function verifyPrizeLink(): Promise<string[]> {
  const problems: string[] = [];
  const winners = await db.select().from(schema.prizeWinners);
  for (const w of winners) {
    if (!w.articleId) continue;
    const [article] = await db
      .select({ id: schema.articles.id })
      .from(schema.articles)
      .where(eq(schema.articles.id, w.articleId))
      .limit(1);
    if (!article) {
      problems.push(`Prize winner ${w.year} points at missing article ${w.articleId}`);
    }
  }
  return problems;
}

async function main() {
  const fromContent = urlsFromContent();
  const fromDb = await urlsFromDatabase();

  const contentSet = new Set(fromContent);
  const dbSet = new Set(fromDb);

  const missingInDb = fromContent.filter((u) => !dbSet.has(u));
  // An extra article inside an imported issue is drift; a whole issue (or
  // book) unknown to src/content was added by an admin.
  const issueOf = (u: string) => u.split("/articles/")[0];
  const extra = fromDb.filter((u) => !contentSet.has(u));
  const addedInAdmin = extra.filter((u) => !contentSet.has(issueOf(u)));
  const extraInDb = extra.filter((u) => contentSet.has(issueOf(u)));
  const prizeProblems = await verifyPrizeLink();

  console.log(`URLs from src/content: ${fromContent.length}`);
  console.log(`URLs from database:    ${fromDb.length}`);

  if (addedInAdmin.length) {
    console.log(`\nAdded through /admin since the import (${addedInAdmin.length}):`);
    for (const u of addedInAdmin) console.log(`    ${u}`);
  }
  if (missingInDb.length) {
    console.error(`\nMissing in database (${missingInDb.length}):`);
    for (const u of missingInDb) console.error(`  - ${u}`);
  }
  if (extraInDb.length) {
    console.error(`\nOnly in database (${extraInDb.length}):`);
    for (const u of extraInDb) console.error(`  + ${u}`);
  }
  if (prizeProblems.length) {
    console.error("\nPrize link problems:");
    for (const p of prizeProblems) console.error(`  ! ${p}`);
  }

  if (missingInDb.length || extraInDb.length || prizeProblems.length) {
    console.error("\nURL sets do NOT match. Do not switch the pages over.");
    process.exitCode = 1;
    return;
  }

  console.log("\nEvery imported URL matches. Safe to read content from the database.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
