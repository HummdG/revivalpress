"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterArticleChange } from "@/lib/admin/revalidate";
import {
  str,
  num,
  parseList,
  slugifyTitle,
  uniqueSlug,
} from "@/lib/admin/form";
import type { ArticleType, AccessLevel } from "@/lib/db/schema";

async function takenSlugs(issueId: string, exceptId?: string) {
  const rows = await db
    .select({ id: schema.articles.id, slug: schema.articles.slug })
    .from(schema.articles)
    .where(eq(schema.articles.issueId, issueId));
  return new Set(
    rows.filter((r) => r.id !== exceptId).map((r) => r.slug),
  );
}

export async function createArticle(issueId: string, formData: FormData) {
  const me = await requireAdmin();

  const title = str(formData.get("title"));
  if (!title) throw new Error("Title is required.");

  const existing = await db
    .select({ position: schema.articles.position })
    .from(schema.articles)
    .where(eq(schema.articles.issueId, issueId));
  const nextPosition =
    existing.reduce((max, r) => Math.max(max, r.position), -1) + 1;

  // Same derivation as the original content modules, plus a numeric suffix if
  // two titles in one issue normalise to the same slug — the DB has a unique
  // constraint on (issueId, slug) and the original slugify had no guard.
  const slug = uniqueSlug(slugifyTitle(title), await takenSlugs(issueId));

  const id = `${issueId}-a${String(nextPosition + 1).padStart(2, "0")}`;

  await db.insert(schema.articles).values({
    id,
    issueId,
    slug,
    title,
    authors: parseList(formData.get("authors")),
    abstract: str(formData.get("abstract")),
    pages: str(formData.get("pages")),
    doi: str(formData.get("doi")),
    type: (str(formData.get("type")) ?? "article") as ArticleType,
    accessLevel: (str(formData.get("accessLevel")) ??
      "subscriber") as AccessLevel,
    position: nextPosition,
    ...stamp(me),
  });

  afterArticleChange(issueId);
  redirect(`/admin/issues/${issueId}`);
}

export async function updateArticle(id: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.articles)
    .where(eq(schema.articles.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown article: ${id}`);

  const title = str(formData.get("title")) ?? current.title;
  const accessLevel = (str(formData.get("accessLevel")) ??
    current.accessLevel) as AccessLevel;

  // The slug is NOT recomputed from the title. It is a live URL, and every
  // existing article slug was derived once from its original title; silently
  // changing it on a typo fix would break inbound links. Renaming the URL is
  // an explicit choice via the "URL slug" field.
  const requestedSlug = str(formData.get("slug"));
  const slug =
    requestedSlug && requestedSlug !== current.slug
      ? uniqueSlug(
          slugifyTitle(requestedSlug),
          await takenSlugs(current.issueId, id),
        )
      : current.slug;

  await db
    .update(schema.articles)
    .set({
      title,
      slug,
      authors: parseList(formData.get("authors")),
      abstract: str(formData.get("abstract")),
      pages: str(formData.get("pages")),
      doi: str(formData.get("doi")),
      type: (str(formData.get("type")) ?? current.type) as ArticleType,
      accessLevel,
      position: num(formData.get("position")) ?? current.position,
      ...stamp(me),
    })
    .where(eq(schema.articles.id, id));

  // Hard when the article became more restricted or its URL moved: serving the
  // cached open version afterwards would be a paywall leak.
  const tightened =
    current.accessLevel === "open" && accessLevel === "subscriber";
  const moved = slug !== current.slug;
  afterArticleChange(current.issueId, tightened || moved ? "hard" : "soft");
}

export async function deleteArticle(id: string) {
  await requireAdmin();

  const [current] = await db
    .select({ issueId: schema.articles.issueId })
    .from(schema.articles)
    .where(eq(schema.articles.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown article: ${id}`);

  await db.delete(schema.articles).where(eq(schema.articles.id, id));

  afterArticleChange(current.issueId, "hard");
  redirect(`/admin/issues/${current.issueId}`);
}
