"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { afterSiteChange, afterPageChange } from "@/lib/admin/revalidate";
import { str, num, parseParagraphs } from "@/lib/admin/form";

export async function updateSiteSettings(formData: FormData) {
  await requireAdmin();

  const values = {
    id: "default",
    name: str(formData.get("name")) ?? "",
    legalName: str(formData.get("legalName")) ?? "",
    url: str(formData.get("url")) ?? "",
    tagline: str(formData.get("tagline")) ?? "",
    mission: parseParagraphs(formData.get("mission")),
    contactSubmissions: str(formData.get("contactSubmissions")) ?? "",
  };
  if (!values.name || !values.legalName || !values.url || !values.tagline) {
    throw new Error("Name, legal name, URL and tagline are all required.");
  }

  await db
    .insert(schema.siteSettings)
    .values(values)
    .onConflictDoUpdate({ target: schema.siteSettings.id, set: values });

  afterSiteChange();
}

export async function updatePageIntro(key: string, formData: FormData) {
  await requireAdmin();

  const intro = str(formData.get("intro"));
  if (!intro) throw new Error("Intro is required.");

  await db
    .insert(schema.pages)
    .values({ key, intro })
    .onConflictDoUpdate({ target: schema.pages.key, set: { intro } });

  afterPageChange(key);
}

export async function upsertPageSection(
  key: string,
  sectionId: string | null,
  formData: FormData,
) {
  await requireAdmin();

  const heading = str(formData.get("heading"));
  const body = parseParagraphs(formData.get("body"));
  if (!heading) throw new Error("Heading is required.");

  if (sectionId) {
    await db
      .update(schema.pageSections)
      .set({
        heading,
        body,
        position: num(formData.get("position")) ?? 0,
      })
      .where(eq(schema.pageSections.id, sectionId));
  } else {
    const siblings = await db
      .select({ position: schema.pageSections.position })
      .from(schema.pageSections)
      .where(eq(schema.pageSections.pageKey, key));
    const nextPosition =
      siblings.reduce((m, r) => Math.max(m, r.position), -1) + 1;
    await db.insert(schema.pageSections).values({
      pageKey: key,
      heading,
      body,
      position: nextPosition,
    });
  }

  afterPageChange(key);
}

export async function deletePageSection(key: string, sectionId: string) {
  await requireAdmin();
  await db
    .delete(schema.pageSections)
    .where(eq(schema.pageSections.id, sectionId));
  afterPageChange(key, "hard");
}
