"use server";

import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/dal";
import { stamp } from "@/lib/admin/stamp";
import { afterIssueChange } from "@/lib/admin/revalidate";
import { warmCover } from "@/lib/admin/warm-cover";
import { uniqueSlug } from "@/lib/admin/form";
import { issuePath, shortArticleSlug } from "@/lib/urls";
import {
  contentHash,
  deleteObject,
  getObjectBytes,
  presignDownload,
  putObject,
  R2_BUCKETS,
} from "@/lib/storage/r2";
import {
  fingerprint,
  parseIssuePdf,
  type ParsedIssue,
} from "@/lib/pdf/issue-parser";
import { countPages, splitIssuePdf } from "@/lib/pdf/split-issue";
import { renderCover } from "@/lib/pdf/cover";

/**
 * Turns one complete issue PDF into a published issue.
 *
 *   1. the browser uploads the PDF to the private bucket (assets.ts)
 *   2. readIssuePdf()     reads it and proposes the issue and its articles.
 *                         Saves nothing.
 *   3. publishIssue()     takes the version a person has checked, cuts the
 *                         article PDFs, draws the cover from page 1 and
 *                         creates everything together.
 *
 * Both start with requireAdmin(): they are POST endpoints in their own right.
 */

/** An uploaded, private PDF that isn't already some issue's file. */
async function loadImportAsset(assetId: string) {
  if (!z.uuid().safeParse(assetId).success) return null;
  const [asset] = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.id, assetId))
    .limit(1);
  if (
    !asset ||
    asset.visibility !== "private" ||
    asset.status !== "ready" ||
    asset.contentType !== "application/pdf"
  ) {
    return null;
  }
  const [used] = await db
    .select({ id: schema.issues.id })
    .from(schema.issues)
    .where(eq(schema.issues.pdfAssetId, assetId))
    .limit(1);
  return used ? null : asset;
}

export type ReadIssueResult =
  | {
      ok: true;
      parsed: ParsedIssue;
      /** Journal named on the cover, if it is one of ours. */
      journalSlug: string | null;
      /** Lets the reviewer open the PDF at a given page. Expires in an hour. */
      previewUrl: string;
    }
  | { ok: false; error: string };

export async function readIssuePdf(assetId: string): Promise<ReadIssueResult> {
  await requireAdmin();

  const asset = await loadImportAsset(assetId);
  if (!asset) return { ok: false, error: "Upload not found. Please try again." };

  let parsed: ParsedIssue;
  try {
    parsed = await parseIssuePdf(await getObjectBytes("private", asset.key));
  } catch (err) {
    console.error("[issue-import] could not read PDF:", err);
    return {
      ok: false,
      error:
        "This PDF could not be read. Check that it opens normally and has no password.",
    };
  }

  const journals = await db
    .select({ slug: schema.journals.slug, title: schema.journals.title })
    .from(schema.journals)
    .orderBy(asc(schema.journals.position));
  const cover = fingerprint(parsed.journalTitle);
  const journal = journals.find((j) => cover.includes(fingerprint(j.title)));

  return {
    ok: true,
    parsed,
    journalSlug: journal?.slug ?? null,
    previewUrl: await presignDownload({
      key: asset.key,
      expiresInSeconds: 3600,
    }),
  };
}

const text = (max: number) => z.string().trim().max(max);

const publishInput = z.object({
  assetId: z.uuid(),
  journalSlug: z.string().min(1),
  volume: z.number().int().min(1).max(999),
  issue: z.number().int().min(1).max(99),
  year: z.number().int().min(1900).max(2200),
  publishedAt: z.union([z.iso.date(), z.literal("")]),
  title: text(300),
  themeBlurb: text(5000),
  frontPages: z.number().int().min(0),
  articles: z
    .array(
      z.object({
        type: z.enum(["article", "book-review", "editorial"]),
        title: text(600).min(1),
        authors: z.array(text(200).min(1)).max(40),
        affiliations: z.array(text(400)).max(40),
        abstract: text(20000),
        pages: text(30),
        accessLevel: z.enum(["open", "subscriber"]),
        startPage: z.number().int().min(1),
        endPage: z.number().int().min(1),
      }),
    )
    .min(1)
    .max(80),
});

const FIELD_NAMES: Record<string, string> = {
  publishedAt: "the published date",
  themeBlurb: "the theme description",
  frontPages: "the number of front pages",
  startPage: "first PDF page",
  endPage: "last PDF page",
  articles: "the list of articles",
};

export type PublishIssueInput = z.infer<typeof publishInput>;
export type PublishIssueResult =
  | { ok: true; issueId: string; url: string; articleCount: number; hasCover: boolean }
  | { ok: false; error: string };

export async function publishIssue(
  input: PublishIssueInput,
): Promise<PublishIssueResult> {
  const session = await requireAdmin();

  const checked = publishInput.safeParse(input);
  if (!checked.success) {
    const { path } = checked.error.issues[0];
    const name = (p: PropertyKey) => FIELD_NAMES[String(p)] ?? String(p);
    const where =
      path[0] === "articles" && typeof path[1] === "number"
        ? `article ${path[1] + 1}${path[2] ? ` (${name(path[2])})` : ""}`
        : name(path[0] ?? "the form");
    return {
      ok: false,
      error: `Please check ${where}. It is missing or not valid.`,
    };
  }
  const data = checked.data;

  const [journal] = await db
    .select({
      shortCode: schema.journals.shortCode,
      urlCode: schema.journals.urlCode,
    })
    .from(schema.journals)
    .where(eq(schema.journals.slug, data.journalSlug))
    .limit(1);
  if (!journal) return { ok: false, error: "Choose a journal." };

  const issueSlug = `v${data.volume}-i${data.issue}`;
  const issueId = `${journal.shortCode.toLowerCase()}-${issueSlug}`;
  const alreadyThere = async () => {
    const [row] = await db
      .select({ id: schema.issues.id })
      .from(schema.issues)
      .where(
        and(
          eq(schema.issues.journalSlug, data.journalSlug),
          eq(schema.issues.volume, data.volume),
          eq(schema.issues.issue, data.issue),
        ),
      )
      .limit(1);
    return Boolean(row);
  };
  const duplicate = {
    ok: false as const,
    error:
      `${journal.shortCode} Volume ${data.volume}, Issue ${data.issue} is already on ` +
      `the website. Edit that issue instead, or correct the numbers above.`,
  };
  if (await alreadyThere()) return duplicate;

  const asset = await loadImportAsset(data.assetId);
  if (!asset) {
    return { ok: false, error: "Upload not found. Please start again." };
  }

  // Same id convention as every existing article; short slugs as in
  // src/lib/urls.ts.
  const taken = new Set<string>();
  const counts = { a: 0, r: 0 };
  const rows = data.articles.map((article, position) => {
    const prefix = article.type === "book-review" ? "r" : "a";
    const slug = uniqueSlug(shortArticleSlug(article.title), taken);
    taken.add(slug);
    return {
      ...article,
      position,
      slug,
      id: `${issueId}-${prefix}${String(++counts[prefix]).padStart(2, "0")}`,
    };
  });

  let files: Uint8Array[];
  let cover: Uint8Array | null = null;
  try {
    const source = await getObjectBytes("private", asset.key);
    const total = await countPages(source);
    if (data.frontPages > total) {
      return {
        ok: false,
        error: `The PDF has ${total} pages. Check the number of front pages.`,
      };
    }
    const bad = rows.findIndex(
      (r) => r.startPage > r.endPage || r.endPage > total,
    );
    if (bad >= 0) {
      return {
        ok: false,
        error: `Check the PDF pages of "${rows[bad].title}". The PDF has ${total} pages.`,
      };
    }
    files = await splitIssuePdf(source, data.frontPages, rows);
    // A copy, because PDF.js takes ownership of the buffer it is given. A
    // cover can be added by hand, so failing to draw one is not fatal.
    cover = await renderCover(source.slice()).catch((err) => {
      console.error("[issue-import] could not draw the cover:", err);
      return null;
    });
  } catch (err) {
    console.error("[issue-import] could not split PDF:", err);
    return { ok: false, error: "The PDF could not be split into articles." };
  }

  // A random part per attempt, so cleaning up after a failed attempt can
  // never touch the files of one that succeeded.
  const attempt = crypto.randomUUID();
  const uploads = rows.map((row, i) => ({
    key: `articles/${row.id}-${contentHash(`${attempt}:${row.id}`)}.pdf`,
    size: files[i].length,
  }));

  const coverKey = `covers/issues/${issueId}-${contentHash(attempt)}.webp`;

  try {
    // Files first: a row must never point at a PDF that isn't there.
    const results = await Promise.allSettled(
      [
        ...uploads.map((u, i) =>
          putObject("private", u.key, files[i], "application/pdf"),
        ),
        cover && putObject("public", coverKey, cover, "image/webp"),
      ],
    );
    const failed = results.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;

    await db.transaction(async (tx) => {
      const [coverAsset] = cover
        ? await tx
            .insert(schema.assets)
            .values({
              visibility: "public",
              bucket: R2_BUCKETS.public!,
              key: coverKey,
              contentType: "image/webp",
              sizeBytes: cover.length,
              originalFilename: `${issueId}-cover.webp`,
              status: "ready",
              uploadedByUserId: session.userId,
            })
            .returning({ id: schema.assets.id })
        : [];
      await tx.insert(schema.issues).values({
        id: issueId,
        journalSlug: data.journalSlug,
        slug: issueSlug,
        volume: data.volume,
        issue: data.issue,
        year: data.year,
        publishedAt: data.publishedAt || null,
        title: data.title || null,
        themeBlurb: data.themeBlurb || null,
        available: true,
        pdfAssetId: asset.id,
        pdfSizeKb: asset.sizeBytes ? Math.round(asset.sizeBytes / 1024) : null,
        coverImageAssetId: coverAsset?.id ?? null,
        position: 0,
        ...stamp(session),
      });
      const assets = await tx
        .insert(schema.assets)
        .values(
          uploads.map((u, i) => ({
            visibility: "private" as const,
            bucket: R2_BUCKETS.private!,
            key: u.key,
            contentType: "application/pdf",
            sizeBytes: u.size,
            originalFilename: `${rows[i].id}.pdf`,
            status: "ready" as const,
            uploadedByUserId: session.userId,
          })),
        )
        .returning({ id: schema.assets.id, key: schema.assets.key });
      const assetIdFor = new Map(assets.map((a) => [a.key, a.id]));
      await tx.insert(schema.articles).values(
        rows.map((row, i) => ({
          id: row.id,
          issueId,
          slug: row.slug,
          title: row.title,
          authors: row.authors,
          affiliations: row.affiliations,
          abstract: row.abstract || null,
          pages: row.pages || null,
          type: row.type,
          accessLevel: row.accessLevel,
          pdfAssetId: assetIdFor.get(uploads[i].key)!,
          position: row.position,
          ...stamp(session),
        })),
      );
    });
  } catch (err) {
    console.error("[issue-import] publish failed:", err);
    await Promise.allSettled([
      ...uploads.map((u) => deleteObject("private", u.key)),
      cover && deleteObject("public", coverKey),
    ]);
    if (await alreadyThere().catch(() => false)) return duplicate;
    return {
      ok: false,
      error:
        "Something went wrong, so nothing was published. Please try again.",
    };
  }

  // Hard: this address may already be cached as "not found", and the
  // homepage should show the new issue to the very next visitor.
  afterIssueChange(data.journalSlug, issueId, "hard");
  if (cover) warmCover(coverKey);
  return {
    ok: true,
    issueId,
    url: issuePath(journal.urlCode, issueSlug),
    articleCount: rows.length,
    hasCover: cover !== null,
  };
}
