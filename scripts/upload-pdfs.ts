import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { db, pool, schema } from "./db";

/**
 * Uploads everything in ./content-pdfs to the PRIVATE R2 bucket and links each
 * file to its issue or article row.
 *
 *   npm run pdfs:upload            # upload and link everything
 *   npm run pdfs:upload -- --issues-only
 *
 * Run `npm run pdfs:fetch` first to populate ./content-pdfs, and make sure the
 * database has been migrated and seeded so the rows exist to link to.
 *
 * Idempotent: a file already present in the asset table (same key) is skipped
 * rather than re-uploaded, so this is safe to re-run after a partial failure.
 */

const BUCKET = process.env.R2_BUCKET_PRIVATE;
const ACCOUNT = process.env.R2_ACCOUNT_ID;
const KEY_ID = process.env.R2_ACCESS_KEY_ID;
const SECRET = process.env.R2_SECRET_ACCESS_KEY;

if (!BUCKET || !ACCOUNT || !KEY_ID || !SECRET) {
  console.error(
    "R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, " +
      "R2_SECRET_ACCESS_KEY and R2_BUCKET_PRIVATE in .env.local.",
  );
  process.exit(1);
}

const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${ACCOUNT}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET },
  // R2 rejects the checksum headers the SDK adds by default.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

async function uploadOne(
  localPath: string,
  key: string,
): Promise<{ assetId: string; bytes: number; skipped: boolean }> {
  const [existing] = await db
    .select({ id: schema.assets.id, size: schema.assets.sizeBytes })
    .from(schema.assets)
    .where(eq(schema.assets.key, key))
    .limit(1);
  if (existing) {
    return { assetId: existing.id, bytes: existing.size ?? 0, skipped: true };
  }

  const body = await readFile(localPath);
  await r2.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: "application/pdf",
    }),
  );

  const [asset] = await db
    .insert(schema.assets)
    .values({
      visibility: "private",
      bucket: BUCKET!,
      key,
      contentType: "application/pdf",
      sizeBytes: body.length,
      originalFilename: localPath.split(/[\\/]/).pop() ?? key,
      status: "ready",
    })
    .returning({ id: schema.assets.id });

  return { assetId: asset.id, bytes: body.length, skipped: false };
}

/** Content-addressed key, so re-uploading an edited PDF gets a new key. */
function keyFor(prefix: string, id: string, body: Buffer): string {
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 10);
  return `${prefix}/${id}-${hash}.pdf`;
}

async function main() {
  const issuesOnly = process.argv.includes("--issues-only");
  let uploaded = 0;
  let skipped = 0;
  let bytes = 0;
  const missing: string[] = [];

  // --- issue PDFs ---
  const issueFiles = await readdir(join("content-pdfs", "issues")).catch(
    () => [] as string[],
  );
  for (const file of issueFiles.filter((f) => f.endsWith(".pdf"))) {
    const issueId = file.replace(/\.pdf$/, "");
    const [row] = await db
      .select({ id: schema.issues.id })
      .from(schema.issues)
      .where(eq(schema.issues.id, issueId))
      .limit(1);
    if (!row) {
      missing.push(`issue ${issueId} is not in the database`);
      continue;
    }
    const localPath = join("content-pdfs", "issues", file);
    const body = await readFile(localPath);
    const res = await uploadOne(localPath, keyFor("issues", issueId, body));
    await db
      .update(schema.issues)
      .set({
        pdfAssetId: res.assetId,
        pdfSizeKb: Math.round(body.length / 1024),
        updatedAt: new Date(),
      })
      .where(eq(schema.issues.id, issueId));
    res.skipped ? skipped++ : uploaded++;
    if (!res.skipped) bytes += res.bytes;
    console.log(
      `  ${res.skipped ? "skip" : "up  "} issue    ${issueId} (${(body.length / 1048576).toFixed(1)} MB)`,
    );
  }

  // --- article PDFs ---
  if (!issuesOnly) {
    const articleFiles = await readdir(join("content-pdfs", "articles")).catch(
      () => [] as string[],
    );
    for (const file of articleFiles.filter((f) => f.endsWith(".pdf"))) {
      const articleId = file.replace(/\.pdf$/, "");
      const [row] = await db
        .select({ id: schema.articles.id })
        .from(schema.articles)
        .where(eq(schema.articles.id, articleId))
        .limit(1);
      if (!row) {
        missing.push(`article ${articleId} is not in the database`);
        continue;
      }
      const localPath = join("content-pdfs", "articles", file);
      const body = await readFile(localPath);
      const res = await uploadOne(localPath, keyFor("articles", articleId, body));
      await db
        .update(schema.articles)
        .set({ pdfAssetId: res.assetId, updatedAt: new Date() })
        .where(eq(schema.articles.id, articleId));
      res.skipped ? skipped++ : uploaded++;
      if (!res.skipped) bytes += res.bytes;
    }
    console.log(`  ${articleFiles.length} article PDFs processed`);
  }

  console.log(
    `\nuploaded ${uploaded} (${(bytes / 1048576).toFixed(1)} MB), skipped ${skipped} already present`,
  );
  if (missing.length) {
    console.log("\nNot linked (run npm run db:seed first?):");
    for (const m of missing.slice(0, 20)) console.log(`  - ${m}`);
    if (missing.length > 20) console.log(`  ... and ${missing.length - 20} more`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
