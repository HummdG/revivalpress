"use server";

import { redirect } from "next/navigation";
import { eq, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterBookChange } from "@/lib/admin/revalidate";
import { str, num, bool, parseList, slugifyTitle } from "@/lib/admin/form";

/** Rendered as a public link, so only real https addresses are accepted. */
function paymentLink(value: FormDataEntryValue | null) {
  const url = str(value);
  if (!url) return null;
  if (!URL.canParse(url) || new URL(url).protocol !== "https:") {
    throw new Error("The payment link must start with https://");
  }
  return url;
}

export async function createBook(formData: FormData) {
  const me = await requireAdmin();

  const title = str(formData.get("title"));
  const overview = str(formData.get("overview"));
  if (!title || !overview) {
    throw new Error("Title and overview are required.");
  }

  const slug = str(formData.get("slug")) ?? slugifyTitle(title);

  const [existing] = await db
    .select({ slug: schema.books.slug })
    .from(schema.books)
    .where(eq(schema.books.slug, slug))
    .limit(1);
  if (existing) throw new Error(`A book already uses the slug "${slug}".`);

  const all = await db.select({ position: schema.books.position }).from(schema.books);
  const nextPosition = all.reduce((m, r) => Math.max(m, r.position), -1) + 1;

  await db.insert(schema.books).values({
    slug,
    title,
    subtitle: str(formData.get("subtitle")),
    editors: parseList(formData.get("editors")),
    authors: parseList(formData.get("authors")),
    isbnEbook: str(formData.get("isbnEbook")),
    isbnPrint: str(formData.get("isbnPrint")),
    pricePounds: num(formData.get("pricePounds")),
    buyUrl: paymentLink(formData.get("buyUrl")),
    pages: num(formData.get("pages")),
    publishedAt: str(formData.get("publishedAt")),
    series: str(formData.get("series")),
    overview,
    status: (str(formData.get("status")) ?? "available") as
      | "available"
      | "forthcoming",
    position: nextPosition,
    ...stamp(me),
  });

  afterBookChange(slug);
  redirect(`/admin/books/${slug}`);
}

export async function updateBook(slug: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.books)
    .where(eq(schema.books.slug, slug))
    .limit(1);
  if (!current) throw new Error(`Unknown book: ${slug}`);

  const featured = bool(formData.get("featured"));

  await db
    .update(schema.books)
    .set({
      title: str(formData.get("title")) ?? current.title,
      subtitle: str(formData.get("subtitle")),
      editors: parseList(formData.get("editors")),
      authors: parseList(formData.get("authors")),
      isbnEbook: str(formData.get("isbnEbook")),
      isbnPrint: str(formData.get("isbnPrint")),
      pricePounds: num(formData.get("pricePounds")),
      buyUrl: paymentLink(formData.get("buyUrl")),
      pages: num(formData.get("pages")),
      publishedAt: str(formData.get("publishedAt")),
      series: str(formData.get("series")),
      overview: str(formData.get("overview")) ?? current.overview,
      status: (str(formData.get("status")) ?? current.status) as
        | "available"
        | "forthcoming",
      featured,
      position: num(formData.get("position")) ?? current.position,
      ...stamp(me),
    })
    .where(eq(schema.books.slug, slug));

  // Only one book is featured on the homepage; promoting this one demotes the
  // rest rather than leaving two competing for the slot.
  if (featured) {
    await db
      .update(schema.books)
      .set({ featured: false })
      .where(ne(schema.books.slug, slug));
  }

  afterBookChange(slug);
}

export async function attachBookCover(slug: string, assetId: string) {
  const me = await requireAdmin();
  await db
    .update(schema.books)
    .set({ coverImageAssetId: assetId, ...stamp(me) })
    .where(eq(schema.books.slug, slug));
  afterBookChange(slug);
}

export async function deleteBook(slug: string) {
  await requireAdmin();
  await db.delete(schema.books).where(eq(schema.books.slug, slug));
  afterBookChange(slug, "hard");
  redirect("/admin/books");
}
