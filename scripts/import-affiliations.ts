import { readFileSync } from "node:fs";
import { asc, eq } from "drizzle-orm";
import { db, pool, schema } from "./db";

/**
 * One-off: fills in the institution and country of every author, read from
 * the note at the foot of each article's first page.
 *
 *   npx tsx scripts/import-affiliations.ts          check, change nothing
 *   npx tsx scripts/import-affiliations.ts --write  save them
 *
 * Safe to re-run: an article that already has institutions is left alone, so
 * corrections made in /admin are never overwritten. Nothing is written unless
 * every name in the file matches the author list in the database.
 */

const write = process.argv.includes("--write");
const file: Record<string, Record<string, string>> = JSON.parse(
  readFileSync(
    new URL("./data/article-affiliations.json", import.meta.url),
    "utf8",
  ),
);

async function main() {
  const rows = await db
    .select({
      id: schema.articles.id,
      authors: schema.articles.authors,
      affiliations: schema.articles.affiliations,
    })
    .from(schema.articles)
    .orderBy(asc(schema.articles.issueId), asc(schema.articles.position));

  const problems: string[] = [];
  const known = new Set(rows.map((r) => r.id));
  for (const id of Object.keys(file)) {
    if (!known.has(id)) problems.push(`${id}: not in the database`);
  }
  const changes: { id: string; affiliations: string[] }[] = [];
  let already = 0;
  for (const row of rows) {
    if (row.affiliations.some(Boolean)) {
      already++;
      continue;
    }
    const listed = file[row.id];
    if (!listed) {
      problems.push(`${row.id}: not in the file`);
      continue;
    }
    const names = Object.keys(listed);
    if (names.join("|") !== row.authors.join("|")) {
      problems.push(`${row.id}: authors differ (${row.authors.join(", ")})`);
      continue;
    }
    changes.push({ id: row.id, affiliations: Object.values(listed) });
  }

  console.log(
    `${rows.length} articles: ${changes.length} to fill in, ${already} already done, ${problems.length} problems.`,
  );
  problems.forEach((p) => console.log(`  ${p}`));
  if (!write) return console.log("Dry run; pass --write to save.");
  if (problems.length) throw new Error("Nothing saved. Fix the problems first.");

  await db.transaction(async (tx) => {
    for (const { id, affiliations } of changes) {
      await tx
        .update(schema.articles)
        .set({
          affiliations,
          updatedAt: new Date(),
          updatedBy: "Institutions import",
        })
        .where(eq(schema.articles.id, id));
    }
  });
  console.log(`Saved ${changes.length} articles.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
