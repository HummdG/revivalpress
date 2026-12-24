"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { deleteReaderPages } from "@/lib/pdf/pages";
import {
  presignUpload,
  headObject,
  deleteObject,
  contentHash,
  extensionFor,
  isStorageConfigured,
  R2_BUCKETS,
  type Bucket,
} from "@/lib/storage/r2";

/**
 * Browser-direct uploads to R2.
 *
 * Files never pass through a Server Action: Next caps action bodies at 1MB and
 * issue PDFs are already 1.8-2.4MB. The flow is
 *
 *   1. createUploadUrl()  — validates, reserves an asset row, returns a
 *                           presigned PUT (small JSON both ways)
 *   2. browser PUTs the bytes straight to R2
 *   3. finalizeUpload()   — HEADs the object to confirm it landed and how big
 *                           it really is, then marks the row ready
 *
 * Every function starts with requireAdmin(). Server Actions are POST requests
 * to whatever route they are used from, so the /admin proxy matcher does not
 * protect them.
 */

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif"];
const MB = 1024 * 1024;

const UPLOAD_KINDS: Record<
  string,
  { bucket: Bucket; types: readonly string[]; maxBytes: number }
> = {
  bookCover: { bucket: "public", types: IMAGE_TYPES, maxBytes: 8 * MB },
  issueCover: { bucket: "public", types: IMAGE_TYPES, maxBytes: 8 * MB },
  journalHero: { bucket: "public", types: IMAGE_TYPES, maxBytes: 12 * MB },
  editorPhoto: { bucket: "public", types: IMAGE_TYPES, maxBytes: 5 * MB },
  // Public on purpose: guideline and style-guide PDFs for authors, never
  // journal content. Issue PDFs stay in the private bucket.
  pagePdf: { bucket: "public", types: ["application/pdf"], maxBytes: 20 * MB },
  issuePdf: {
    bucket: "private",
    types: ["application/pdf"],
    maxBytes: 200 * MB,
  },
};

export type UploadKind =
  | "bookCover"
  | "issueCover"
  | "journalHero"
  | "editorPhoto"
  | "pagePdf"
  | "issuePdf";

const createUploadUrlInput = z.object({
  kind: z.enum([
    "bookCover",
    "issueCover",
    "journalHero",
    "editorPhoto",
    "pagePdf",
    "issuePdf",
  ]),
  /** Slug/id of the row the file belongs to — shapes the object key. */
  ownerId: z.string().min(1).max(200),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(150),
  sizeBytes: z.number().int().positive(),
});

export type CreateUploadUrlResult =
  | { ok: true; assetId: string; uploadUrl: string; key: string }
  | { ok: false; error: string };

export async function createUploadUrl(
  input: z.infer<typeof createUploadUrlInput>,
): Promise<CreateUploadUrlResult> {
  const session = await requireAdmin();

  if (!isStorageConfigured()) {
    return { ok: false, error: "File storage is not configured." };
  }

  const parsed = createUploadUrlInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid upload request." };
  }
  const { kind, ownerId, filename, contentType, sizeBytes } = parsed.data;
  const rules = UPLOAD_KINDS[kind];

  if (!rules.types.includes(contentType)) {
    return {
      ok: false,
      error: `${contentType} is not allowed here. Accepted: ${rules.types.join(", ")}.`,
    };
  }
  if (sizeBytes > rules.maxBytes) {
    return {
      ok: false,
      error: `File is ${(sizeBytes / MB).toFixed(1)}MB; the limit for this is ${Math.round(
        rules.maxBytes / MB,
      )}MB.`,
    };
  }

  const bucket = rules.bucket;
  const ext = extensionFor(filename);
  // Hash of the upload's identity, not its bytes — enough to make the key
  // unique and unguessable without reading the file server-side.
  const hash = contentHash(`${ownerId}:${filename}:${sizeBytes}:${Date.now()}`);
  const key = keyFor(kind, ownerId, hash, ext);

  const [asset] = await db
    .insert(schema.assets)
    .values({
      visibility: bucket,
      bucket: R2_BUCKETS[bucket]!,
      key,
      contentType,
      sizeBytes,
      originalFilename: filename,
      status: "pending",
      uploadedByUserId: session.userId,
    })
    .returning({ id: schema.assets.id });

  const uploadUrl = await presignUpload({
    bucket,
    key,
    contentType,
    contentLength: sizeBytes,
  });

  return { ok: true, assetId: asset.id, uploadUrl, key };
}

function keyFor(
  kind: UploadKind,
  ownerId: string,
  hash: string,
  ext: string,
): string {
  const safe = ownerId
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
  switch (kind) {
    case "bookCover":
      return `covers/books/${safe}-${hash}${ext}`;
    case "issueCover":
      return `covers/issues/${safe}-${hash}${ext}`;
    case "journalHero":
      return `journals/${safe}/hero-${hash}${ext}`;
    case "editorPhoto":
      return `editors/${safe}-${hash}${ext}`;
    case "pagePdf":
      return `pages/${safe}-${hash}.pdf`;
    case "issuePdf":
      return `issues/${safe}-${hash}.pdf`;
  }
}

export type FinalizeResult =
  | { ok: true; assetId: string; sizeBytes: number }
  | { ok: false; error: string };

/**
 * Confirms the object actually exists in R2 and records its real size — the
 * only size we trust, since the one supplied at presign time came from the
 * client.
 */
export async function finalizeUpload(assetId: string): Promise<FinalizeResult> {
  await requireAdmin();

  const [asset] = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (!asset) return { ok: false, error: "Unknown upload." };

  try {
    const head = await headObject(asset.visibility, asset.key);
    const actualSize = head.ContentLength ?? asset.sizeBytes ?? 0;
    await db
      .update(schema.assets)
      .set({ status: "ready", sizeBytes: actualSize })
      .where(eq(schema.assets.id, assetId));
    return { ok: true, assetId, sizeBytes: actualSize };
  } catch {
    return {
      ok: false,
      error: "The file did not arrive in storage. Please try uploading again.",
    };
  }
}

/**
 * Deletes an asset from R2 and the database. Callers should clear any
 * *AssetId column pointing at it first — the FKs are ON DELETE SET NULL, so a
 * stale reference degrades to "no image" rather than erroring, but the page
 * would quietly lose its picture.
 */
export async function deleteAsset(assetId: string): Promise<{ ok: boolean }> {
  await requireAdmin();

  const [asset] = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (!asset) return { ok: false };

  try {
    if (asset.visibility === "private") await deleteReaderPages(asset.id);
    await deleteObject(asset.visibility, asset.key);
  } catch (err) {
    // Delete the row regardless: an orphaned object costs a little storage,
    // an orphaned row breaks the UI.
    console.warn("[assets] R2 delete failed, removing row anyway:", err);
  }
  await db.delete(schema.assets).where(eq(schema.assets.id, assetId));
  return { ok: true };
}
