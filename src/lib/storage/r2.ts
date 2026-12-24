import "server-only";
import { createHash } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Cloudflare R2 access.
 *
 * Two buckets, because R2 public access is a per-bucket setting and issue
 * PDFs must never be reachable without a signature:
 *
 *   public  — book covers, journal hero images, editor photos, issue covers.
 *             Served straight from R2_PUBLIC_BASE_URL, no signing.
 *   private — issue PDFs. Only ever reachable via a short-lived presigned GET
 *             handed out by /api/issues/[issueId]/download after a
 *             subscription check.
 */

export type Bucket = "public" | "private";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

export const R2_BUCKETS: Record<Bucket, string | undefined> = {
  public: process.env.R2_BUCKET_PUBLIC,
  private: process.env.R2_BUCKET_PRIVATE,
};

/**
 * Mirrors `isStripeConfigured()` — lets the app boot and build without R2
 * credentials so local work on unrelated pages isn't blocked. Every function
 * below that talks to R2 throws if this is false.
 */
export function isStorageConfigured(): boolean {
  return Boolean(
    accountId &&
      accessKeyId &&
      secretAccessKey &&
      R2_BUCKETS.public &&
      R2_BUCKETS.private,
  );
}

let cachedClient: S3Client | undefined;

function client(): S3Client {
  if (!isStorageConfigured()) {
    throw new Error(
      "R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, " +
        "R2_SECRET_ACCESS_KEY, R2_BUCKET_PUBLIC and R2_BUCKET_PRIVATE.",
    );
  }
  cachedClient ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: accessKeyId!,
      secretAccessKey: secretAccessKey!,
    },
    // REQUIRED for R2. Since v3.729 the AWS SDK adds x-amz-sdk-checksum-algorithm
    // and x-amz-checksum-crc32 to PutObject by default. R2 does not accept them
    // on a presigned browser PUT and fails with a bare "SignatureDoesNotMatch"
    // that gives no hint at the cause. (Installed SDK here: 3.1121.x.)
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return cachedClient;
}

function bucketName(bucket: Bucket): string {
  const name = R2_BUCKETS[bucket];
  if (!name) throw new Error(`R2 bucket "${bucket}" is not configured.`);
  return name;
}

// --- Keys ---------------------------------------------------------------

/**
 * Short content hash, used to make public keys immutable: a changed file gets
 * a new key, so the old URL can be cached forever and never goes stale.
 */
export function contentHash(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 10);
}

/** Strip anything that would be awkward or ambiguous inside an object key. */
function safeSegment(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

export function extensionFor(filename: string): string {
  const match = /\.([a-zA-Z0-9]{1,8})$/.exec(filename);
  return match ? `.${match[1].toLowerCase()}` : "";
}

export const keys = {
  bookCover: (slug: string, hash: string, ext: string) =>
    `covers/books/${safeSegment(slug)}-${hash}${ext}`,
  issueCover: (issueId: string, hash: string, ext: string) =>
    `covers/issues/${safeSegment(issueId)}-${hash}${ext}`,
  journalHero: (journalSlug: string, hash: string, ext: string) =>
    `journals/${safeSegment(journalSlug)}/hero-${hash}${ext}`,
  editorPhoto: (editorId: string, hash: string, ext: string) =>
    `editors/${safeSegment(editorId)}-${hash}${ext}`,
  /** Private. No hash — the key is stable and never publicly exposed. */
  issuePdf: (issueId: string) => `issues/${safeSegment(issueId)}.pdf`,
  /** Private. Page images for the on-site reader, made from a PDF asset. */
  readerPage: (assetId: string, page: number) => `reader/${assetId}/${page}.webp`,
  readerManifest: (assetId: string) => `reader/${assetId}/manifest.json`,
};

// --- URLs ---------------------------------------------------------------

/** Public, unsigned URL. Only valid for objects in the public bucket. */
export function publicUrl(key: string): string {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) {
    throw new Error("R2_PUBLIC_BASE_URL is not set.");
  }
  return `${base.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
}

/**
 * Presigned PUT so the browser can upload straight to R2.
 *
 * Uploads must not go through a Server Action: Next caps action bodies at 1MB
 * and issue PDFs are 1.8-2.4MB. This keeps the bytes off our functions
 * entirely.
 */
export async function presignUpload(opts: {
  bucket: Bucket;
  key: string;
  contentType: string;
  /** Binds the signature to the declared size so a client can't swap in a
   *  much larger file than the one we size-checked. */
  contentLength: number;
  expiresInSeconds?: number;
}): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: bucketName(opts.bucket),
    Key: opts.key,
    ContentType: opts.contentType,
    ContentLength: opts.contentLength,
  });
  return getSignedUrl(client(), command, {
    expiresIn: opts.expiresInSeconds ?? 300,
  });
}

/** Whole object into memory. For admin processing only, never for downloads. */
export async function getObjectBytes(
  bucket: Bucket,
  key: string,
): Promise<Uint8Array> {
  const res = await client().send(
    new GetObjectCommand({ Bucket: bucketName(bucket), Key: key }),
  );
  if (!res.Body) throw new Error(`Empty object: ${key}`);
  return res.Body.transformToByteArray();
}

/** Server-side write, for files we generate ourselves. */
export async function putObject(
  bucket: Bucket,
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  await client().send(
    new PutObjectCommand({
      Bucket: bucketName(bucket),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

/** Confirms an uploaded object really landed, and how big it actually is. */
export async function headObject(bucket: Bucket, key: string) {
  return client().send(
    new HeadObjectCommand({ Bucket: bucketName(bucket), Key: key }),
  );
}

/** Whether an object is there. Any other failure is thrown, not hidden. */
export async function objectExists(bucket: Bucket, key: string): Promise<boolean> {
  try {
    await headObject(bucket, key);
    return true;
  } catch (err) {
    if (isMissingObject(err)) return false;
    throw err;
  }
}

export function isMissingObject(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === "NoSuchKey" || e?.$metadata?.httpStatusCode === 404;
}

/**
 * Presigned GET for a private object. Keep the TTL short — the URL is a
 * bearer token for the file and may be copied out of the address bar.
 */
export async function presignDownload(opts: {
  key: string;
  expiresInSeconds?: number;
  /** Sets Content-Disposition so the browser saves rather than renders it. */
  downloadFilename?: string;
}): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: bucketName("private"),
    Key: opts.key,
    ...(opts.downloadFilename
      ? {
          ResponseContentDisposition: `attachment; filename="${opts.downloadFilename.replace(
            /"/g,
            "",
          )}"`,
        }
      : {}),
  });
  return getSignedUrl(client(), command, {
    expiresIn: opts.expiresInSeconds ?? 60,
  });
}

export async function deleteObject(bucket: Bucket, key: string): Promise<void> {
  await client().send(
    new DeleteObjectCommand({ Bucket: bucketName(bucket), Key: key }),
  );
}
