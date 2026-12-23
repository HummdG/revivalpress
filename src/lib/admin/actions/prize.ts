"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterPrizeChange } from "@/lib/admin/revalidate";
import { str, num, parseList, parseParagraphs } from "@/lib/admin/form";

export async function updatePrizeMeta(formData: FormData) {
  const me = await requireAdmin();

  const values = {
    id: "default",
    name: str(formData.get("name")) ?? "",
    awardedBy: str(formData.get("awardedBy")) ?? "",
    announcedIn: str(formData.get("announcedIn")) ?? "",
    description: parseParagraphs(formData.get("description")),
    ...stamp(me),
  };
  if (!values.name || !values.awardedBy || !values.announcedIn) {
    throw new Error("Name, awarded by and announced in are all required.");
  }

  await db
    .insert(schema.prizeMeta)
    .values(values)
    .onConflictDoUpdate({ target: schema.prizeMeta.id, set: values });

  afterPrizeChange();
}

export async function createPrizeWinner(formData: FormData) {
  const me = await requireAdmin();

  const year = num(formData.get("year"));
  const articleTitle = str(formData.get("articleTitle"));
  const citation = str(formData.get("citation"));
  if (!year || !articleTitle || !citation) {
    throw new Error("Year, article title and citation are required.");
  }

  await db.insert(schema.prizeWinners).values({
    year,
    authors: parseList(formData.get("authors")),
    articleTitle,
    citation,
    // Optional link to the winning article. Stored as a foreign key, so the
    // "Read the article" link can never point at a slug that no longer exists.
    articleId: str(formData.get("articleId")),
    position: 0,
    ...stamp(me),
  });

  afterPrizeChange();
}

export async function updatePrizeWinner(id: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.prizeWinners)
    .where(eq(schema.prizeWinners.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown prize winner: ${id}`);

  await db
    .update(schema.prizeWinners)
    .set({
      year: num(formData.get("year")) ?? current.year,
      authors: parseList(formData.get("authors")),
      articleTitle: str(formData.get("articleTitle")) ?? current.articleTitle,
      citation: str(formData.get("citation")) ?? current.citation,
      articleId: str(formData.get("articleId")),
      ...stamp(me),
    })
    .where(eq(schema.prizeWinners.id, id));

  afterPrizeChange();
}

export async function deletePrizeWinner(id: string) {
  await requireAdmin();
  await db.delete(schema.prizeWinners).where(eq(schema.prizeWinners.id, id));
  afterPrizeChange("hard");
}
