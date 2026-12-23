import { asc, eq } from "drizzle-orm";
import { db, pool, schema } from "./db";
import { shortArticleSlug } from "../src/lib/urls";
import { uniqueSlug } from "../src/lib/admin/form";

/**
 * One-off: gives every article a short slug and keeps the old one in
 * `previousSlugs`, so its old address redirects to the new one.
 *
 *   npx tsx scripts/shorten-article-slugs.ts          list the changes
 *   npx tsx scripts/shorten-article-slugs.ts --write  make them
 *
 * Safe to re-run: an article that already has previousSlugs has been moved
 * once and is left alone, so no live short address is ever moved again.
 * Run it only after the code that serves the short addresses is deployed;
 * until then the old code looks articles up by `slug` alone.
 */

const write = process.argv.includes("--write");

async function main() {
  const rows = await db
    .select()
    .from(schema.articles)
    .orderBy(asc(schema.articles.issueId), asc(schema.articles.position));

  // Slugs in use per issue, old ones included: an old address must keep
  // pointing at exactly one article.
  const taken = new Map<string, Set<string>>();
  for (const a of rows) {
    const set = taken.get(a.issueId) ?? new Set<string>();
    set.add(a.slug);
    a.previousSlugs.forEach((s) => set.add(s));
    taken.set(a.issueId, set);
  }

  let changed = 0;
  for (const a of rows) {
    if (a.previousSlugs.length > 0) continue;
    const base = shortArticleSlug(a.title);
    if (base === a.slug) continue;
    const set = taken.get(a.issueId)!;
    const slug = uniqueSlug(base, set);
    set.add(slug);
    changed++;
    console.log(`${a.issueId}  ${a.slug}\n${" ".repeat(a.issueId.length)}  -> ${slug}`);
    if (write) {
      await db
        .update(schema.articles)
        .set({
          slug,
          previousSlugs: [a.slug],
          updatedAt: new Date(),
          updatedBy: "Short URL migration",
        })
        .where(eq(schema.articles.id, a.id));
    }
  }
  console.log(
    `\n${changed} article${changed === 1 ? "" : "s"} ${write ? "updated" : "would change (dry run; pass --write)"}.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
