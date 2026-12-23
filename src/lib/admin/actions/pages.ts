"use server";

import { and, eq } from "drizzle-orm";
import { publicUrl } from "@/lib/storage/r2";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterSiteChange, afterPageChange } from "@/lib/admin/revalidate";
import { str, num, parseParagraphs } from "@/lib/admin/form";

export async function updateSiteSettings(formData: FormData) {
  const me = await requireAdmin();

  const values = {
    id: "default",
    name: str(formData.get("name")) ?? "",
    legalName: str(formData.get("legalName")) ?? "",
    url: str(formData.get("url")) ?? "",
    tagline: str(formData.get("tagline")) ?? "",
    mission: parseParagraphs(formData.get("mission")),
    contactSubmissions: str(formData.get("contactSubmissions")) ?? "",
    ...stamp(me),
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
  const me = await requireAdmin();

  const intro = str(formData.get("intro"));
  if (!intro) throw new Error("Intro is required.");

  await db
    .insert(schema.pages)
    .values({ key, intro, ...stamp(me) })
    .onConflictDoUpdate({
      target: schema.pages.key,
      set: { intro, ...stamp(me) },
    });

  afterPageChange(key);
}

export async function upsertPageSection(
  key: string,
  sectionId: string | null,
  formData: FormData,
) {
  const me = await requireAdmin();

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
        ...stamp(me),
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
      ...stamp(me),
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

async function sectionOf(key: string, sectionId: string) {
  const [section] = await db
    .select()
    .from(schema.pageSections)
    .where(
      and(
        eq(schema.pageSections.id, sectionId),
        eq(schema.pageSections.pageKey, key),
      ),
    )
    .limit(1);
  if (!section) throw new Error("Unknown section.");
  return section;
}

/** Adds an uploaded PDF to a section as a download button. */
export async function addSectionAttachment(
  key: string,
  sectionId: string,
  assetId: string,
  label: string,
) {
  const me = await requireAdmin();
  const section = await sectionOf(key, sectionId);
  const [asset] = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (
    !asset ||
    asset.status !== "ready" ||
    asset.visibility !== "public" ||
    asset.contentType !== "application/pdf"
  ) {
    throw new Error("That upload is not a finished public PDF.");
  }
  const name =
    label.trim().slice(0, 200) ||
    `Download ${asset.originalFilename ?? "PDF"}`;
  await db
    .update(schema.pageSections)
    .set({
      attachments: [
        ...section.attachments,
        { label: name, url: publicUrl(asset.key) },
      ],
      ...stamp(me),
    })
    .where(eq(schema.pageSections.id, sectionId));
  afterPageChange(key);
}

/** Renames a section's download button. */
export async function renameSectionAttachment(
  key: string,
  sectionId: string,
  index: number,
  formData: FormData,
) {
  const me = await requireAdmin();
  const section = await sectionOf(key, sectionId);
  const label = str(formData.get("label"));
  if (!label || !section.attachments[index]) return;
  await db
    .update(schema.pageSections)
    .set({
      attachments: section.attachments.map((a, i) =>
        i === index ? { ...a, label } : a,
      ),
      ...stamp(me),
    })
    .where(eq(schema.pageSections.id, sectionId));
  afterPageChange(key);
}

/** Takes a download button off a section. The file itself stays in Files. */
export async function removeSectionAttachment(
  key: string,
  sectionId: string,
  index: number,
) {
  const me = await requireAdmin();
  const section = await sectionOf(key, sectionId);
  await db
    .update(schema.pageSections)
    .set({
      attachments: section.attachments.filter((_, i) => i !== index),
      ...stamp(me),
    })
    .where(eq(schema.pageSections.id, sectionId));
  afterPageChange(key, "hard");
}
