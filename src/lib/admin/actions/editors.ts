"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import {
  afterEditorChange,
  afterFeaturedEditorChange,
} from "@/lib/admin/revalidate";
import { str, num, slugifyTitle } from "@/lib/admin/form";
import type { EditorRole } from "@/lib/db/schema";

// --- Journal editorial boards (/journals/[slug]) --------------------------

export async function createEditor(formData: FormData) {
  const me = await requireAdmin();

  const journalSlug = str(formData.get("journalSlug"));
  const name = str(formData.get("name"));
  const affiliation = str(formData.get("affiliation"));
  if (!journalSlug || !name || !affiliation) {
    throw new Error("Journal, name and affiliation are required.");
  }

  // Matches the id convention the existing 69 records use.
  const id = `${journalSlug}-${slugifyTitle(name)}`;

  const [existing] = await db
    .select({ id: schema.editors.id })
    .from(schema.editors)
    .where(eq(schema.editors.id, id))
    .limit(1);
  if (existing) {
    throw new Error(`${name} is already listed on this journal.`);
  }

  const siblings = await db
    .select({ position: schema.editors.position })
    .from(schema.editors)
    .where(eq(schema.editors.journalSlug, journalSlug));
  const nextPosition =
    siblings.reduce((m, r) => Math.max(m, r.position), -1) + 1;

  await db.insert(schema.editors).values({
    id,
    journalSlug,
    name,
    honorific: str(formData.get("honorific")),
    title: str(formData.get("title")),
    affiliation,
    country: str(formData.get("country")),
    role: (str(formData.get("role")) ?? "editorial-board") as EditorRole,
    bio: str(formData.get("bio")),
    position: nextPosition,
    ...stamp(me),
  });

  afterEditorChange(journalSlug);
  redirect(`/admin/editors?journal=${journalSlug}`);
}

export async function updateEditor(id: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.editors)
    .where(eq(schema.editors.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown editor: ${id}`);

  await db
    .update(schema.editors)
    .set({
      name: str(formData.get("name")) ?? current.name,
      honorific: str(formData.get("honorific")),
      title: str(formData.get("title")),
      affiliation: str(formData.get("affiliation")) ?? current.affiliation,
      country: str(formData.get("country")),
      role: (str(formData.get("role")) ?? current.role) as EditorRole,
      bio: str(formData.get("bio")),
      position: num(formData.get("position")) ?? current.position,
      ...stamp(me),
    })
    .where(eq(schema.editors.id, id));

  afterEditorChange(current.journalSlug);
  redirect(
    `/admin/editors?journal=${current.journalSlug}&saved=${encodeURIComponent(id)}`,
  );
}

export async function attachEditorPhoto(id: string, assetId: string) {
  const me = await requireAdmin();
  const [current] = await db
    .select({ journalSlug: schema.editors.journalSlug })
    .from(schema.editors)
    .where(eq(schema.editors.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown editor: ${id}`);

  await db
    .update(schema.editors)
    .set({ photoAssetId: assetId, ...stamp(me) })
    .where(eq(schema.editors.id, id));
  afterEditorChange(current.journalSlug);
}

export async function deleteEditor(id: string) {
  await requireAdmin();
  const [current] = await db
    .select({ journalSlug: schema.editors.journalSlug })
    .from(schema.editors)
    .where(eq(schema.editors.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown editor: ${id}`);

  await db.delete(schema.editors).where(eq(schema.editors.id, id));
  afterEditorChange(current.journalSlug, "hard");
  redirect(`/admin/editors?journal=${current.journalSlug}`);
}

// --- Featured editors (/editorial-team) ----------------------------------
//
// A separate table, not a flag on the boards above: these three people have
// free-text roles ("Managing Editor") that are not journal editor roles, and
// only one of them appears in the per-journal boards at all.

export async function createFeaturedEditor(formData: FormData) {
  const me = await requireAdmin();

  const name = str(formData.get("name"));
  const role = str(formData.get("role"));
  const affiliation = str(formData.get("affiliation"));
  if (!name || !role || !affiliation) {
    throw new Error("Name, role and affiliation are required.");
  }

  const all = await db
    .select({ position: schema.featuredEditors.position })
    .from(schema.featuredEditors);
  const nextPosition = all.reduce((m, r) => Math.max(m, r.position), -1) + 1;

  await db.insert(schema.featuredEditors).values({
    name,
    role,
    affiliation,
    position: nextPosition,
    ...stamp(me),
  });

  afterFeaturedEditorChange();
}

export async function updateFeaturedEditor(id: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.featuredEditors)
    .where(eq(schema.featuredEditors.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown entry: ${id}`);

  await db
    .update(schema.featuredEditors)
    .set({
      name: str(formData.get("name")) ?? current.name,
      role: str(formData.get("role")) ?? current.role,
      affiliation: str(formData.get("affiliation")) ?? current.affiliation,
      position: num(formData.get("position")) ?? current.position,
      ...stamp(me),
    })
    .where(eq(schema.featuredEditors.id, id));

  afterFeaturedEditorChange();
  redirect(`/admin/editors?saved=${encodeURIComponent(id)}#featured`);
}

export async function attachFeaturedEditorPhoto(id: string, assetId: string) {
  const me = await requireAdmin();
  await db
    .update(schema.featuredEditors)
    .set({ photoAssetId: assetId, ...stamp(me) })
    .where(eq(schema.featuredEditors.id, id));
  afterFeaturedEditorChange();
}

export async function deleteFeaturedEditor(id: string) {
  await requireAdmin();
  await db
    .delete(schema.featuredEditors)
    .where(eq(schema.featuredEditors.id, id));
  afterFeaturedEditorChange("hard");
}
