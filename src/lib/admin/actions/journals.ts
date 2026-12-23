"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterJournalChange } from "@/lib/admin/revalidate";
import { str, num, bool, parseParagraphs } from "@/lib/admin/form";
import type { SubscriptionTier } from "@/lib/db/schema";

export async function updateJournal(slug: string, formData: FormData) {
  const me = await requireAdmin();

  const [current] = await db
    .select()
    .from(schema.journals)
    .where(eq(schema.journals.slug, slug))
    .limit(1);
  if (!current) throw new Error(`Unknown journal: ${slug}`);

  const tierValue = str(formData.get("subscriptionTier"));
  const published = bool(formData.get("published"));

  await db
    .update(schema.journals)
    .set({
      title: str(formData.get("title")) ?? current.title,
      shortCode: str(formData.get("shortCode")) ?? current.shortCode,
      tagline: str(formData.get("tagline")) ?? current.tagline,
      printIssn: str(formData.get("printIssn")),
      onlineIssn: str(formData.get("onlineIssn")),
      frequency: str(formData.get("frequency")),
      established: num(formData.get("established")),
      scope: parseParagraphs(formData.get("scope")),
      about: parseParagraphs(formData.get("about")),
      submissionWordMin: num(formData.get("submissionWordMin")),
      submissionWordMax: num(formData.get("submissionWordMax")),
      contactName: str(formData.get("contactName")) ?? current.contactName,
      contactEmail: str(formData.get("contactEmail")) ?? current.contactEmail,
      // Which Stripe tier unlocks this journal. Null means nothing can unlock
      // it, so its subscriber articles become unreachable rather than free —
      // the paywall fails closed.
      subscriptionTier: (tierValue as SubscriptionTier | null) ?? null,
      published,
      position: num(formData.get("position")) ?? current.position,
      ...stamp(me),
    })
    .where(eq(schema.journals.slug, slug));

  const unpublished = current.published && !published;
  afterJournalChange(slug, unpublished ? "hard" : "soft");
}

export async function attachJournalHero(slug: string, assetId: string) {
  const me = await requireAdmin();
  await db
    .update(schema.journals)
    .set({ heroImageAssetId: assetId, ...stamp(me) })
    .where(eq(schema.journals.slug, slug));
  afterJournalChange(slug);
}
