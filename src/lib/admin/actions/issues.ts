"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterIssueChange } from "@/lib/admin/revalidate";
import { warmCover } from "@/lib/admin/warm-cover";
import { str, num, bool } from "@/lib/admin/form";

/**
 * Every exported action here starts with requireAdmin(). Server Actions are
 * POST requests to the route they are used from — the /admin proxy matcher
 * does not protect them, and the admin layout's check does not extend to them.
 */

function slugFor(volume: number, issue: number) {
  return `v${volume}-i${issue}`;
}

export async function createIssue(formData: FormData) {
  const me = await requireAdmin();

  const journalSlug = str(formData.get("journalSlug"));
  const volume = num(formData.get("volume"));
  const issue = num(formData.get("issue"));
  const year = num(formData.get("year"));
  if (!journalSlug || !volume || !issue || !year) {
    throw new Error("Journal, volume, issue and year are all required.");
  }

  const [journal] = await db
    .select({ shortCode: schema.journals.shortCode })
    .from(schema.journals)
    .where(eq(schema.journals.slug, journalSlug))
    .limit(1);
  if (!journal) throw new Error(`Unknown journal: ${journalSlug}`);

  // Matches the existing id convention, e.g. "ltims-v1-i1".
  const id = `${journal.shortCode.toLowerCase()}-v${volume}-i${issue}`;

  const [existing] = await db
    .select({ id: schema.issues.id })
    .from(schema.issues)
    .where(eq(schema.issues.id, id))
    .limit(1);
  if (existing) {
    throw new Error(`Issue ${id} already exists.`);
  }

  await db.insert(schema.issues).values({
    id,
    journalSlug,
    slug: slugFor(volume, issue),
    volume,
    issue,
    year,
    publishedAt: str(formData.get("publishedAt")),
    title: str(formData.get("title")),
    themeBlurb: str(formData.get("themeBlurb")),
    available: bool(formData.get("available")),
    position: 0,
    ...stamp(me),
  });

  afterIssueChange(journalSlug, id);
  redirect(`/admin/issues/${id}`);
}

export async function updateIssue(id: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.issues)
    .where(eq(schema.issues.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown issue: ${id}`);

  const volume = num(formData.get("volume")) ?? current.volume;
  const issue = num(formData.get("issue")) ?? current.issue;

  await db
    .update(schema.issues)
    .set({
      volume,
      issue,
      // Kept in step with volume/issue. Note this changes the issue's public
      // URL; the id (and therefore article FKs) stays put.
      slug: slugFor(volume, issue),
      year: num(formData.get("year")) ?? current.year,
      publishedAt: str(formData.get("publishedAt")),
      title: str(formData.get("title")),
      themeBlurb: str(formData.get("themeBlurb")),
      available: bool(formData.get("available")),
      ...stamp(me),
    })
    .where(eq(schema.issues.id, id));

  // "hard": if an issue is being withdrawn or its URL changed, continuing to
  // serve the old page from cache would be wrong rather than merely stale.
  afterIssueChange(current.journalSlug, id, "hard");
}

export async function attachIssuePdf(issueId: string, assetId: string) {
  const me = await requireAdmin();

  const [current] = await db
    .select({ journalSlug: schema.issues.journalSlug })
    .from(schema.issues)
    .where(eq(schema.issues.id, issueId))
    .limit(1);
  if (!current) throw new Error(`Unknown issue: ${issueId}`);

  const [asset] = await db
    .select({ size: schema.assets.sizeBytes, visibility: schema.assets.visibility })
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (!asset) throw new Error("Unknown upload.");
  if (asset.visibility !== "private") {
    // A paywalled PDF in the public bucket would be readable by anyone with
    // the URL, no subscription required.
    throw new Error("Issue PDFs must live in the private bucket.");
  }

  await db
    .update(schema.issues)
    .set({
      pdfAssetId: assetId,
      pdfSizeKb: asset.size ? Math.round(asset.size / 1024) : null,
      ...stamp(me),
    })
    .where(eq(schema.issues.id, issueId));

  afterIssueChange(current.journalSlug, issueId, "hard");
}

export async function attachIssueCover(issueId: string, assetId: string) {
  const me = await requireAdmin();

  const [current] = await db
    .select({ journalSlug: schema.issues.journalSlug })
    .from(schema.issues)
    .where(eq(schema.issues.id, issueId))
    .limit(1);
  if (!current) throw new Error(`Unknown issue: ${issueId}`);

  await db
    .update(schema.issues)
    .set({ coverImageAssetId: assetId, ...stamp(me) })
    .where(eq(schema.issues.id, issueId));

  const [cover] = await db
    .select({ key: schema.assets.key, visibility: schema.assets.visibility })
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (cover?.visibility === "public") warmCover(cover.key);

  afterIssueChange(current.journalSlug, issueId);
}

export async function detachIssuePdf(issueId: string) {
  const me = await requireAdmin();

  const [current] = await db
    .select({ journalSlug: schema.issues.journalSlug })
    .from(schema.issues)
    .where(eq(schema.issues.id, issueId))
    .limit(1);
  if (!current) throw new Error(`Unknown issue: ${issueId}`);

  await db
    .update(schema.issues)
    .set({ pdfAssetId: null, pdfSizeKb: null, ...stamp(me) })
    .where(eq(schema.issues.id, issueId));

  // Hard: the download button must stop appearing immediately.
  afterIssueChange(current.journalSlug, issueId, "hard");
}

export async function deleteIssue(id: string) {
  await requireAdmin();

  const [current] = await db
    .select({ journalSlug: schema.issues.journalSlug })
    .from(schema.issues)
    .where(eq(schema.issues.id, id))
    .limit(1);
  if (!current) throw new Error(`Unknown issue: ${id}`);

  // Articles cascade via the FK.
  await db.delete(schema.issues).where(eq(schema.issues.id, id));

  afterIssueChange(current.journalSlug, id, "hard");
  redirect("/admin/issues");
}
