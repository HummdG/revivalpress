import type {
  SubscriptionTier,
  ArticleType,
  AccessLevel,
  EditorRole,
} from "./db/schema";

/**
 * The shapes the pages consume.
 *
 * These deliberately mirror the Zod-inferred types that used to come from
 * src/content/schemas.ts, field name for field name, so switching the pages
 * from the TypeScript modules to the database stays a mechanical change.
 *
 * One convention worth knowing: `heroImagePath`, `coverImagePath` and
 * `photoPath` keep their old names but now hold a *resolved* URL — either an
 * uploaded R2 asset URL or the original "/images/..." path. Pages pass them
 * straight to next/image either way and never need to know which it was.
 */

export type Journal = {
  /** Internal identity: editor ids, cache tags, indexer config. */
  slug: string;
  /** The journal's part of its public URLs; see src/lib/urls.ts. */
  code: string;
  shortCode: string;
  title: string;
  tagline: string;
  printIssn?: string;
  onlineIssn?: string;
  frequency?: string;
  established?: number;
  scope: string[];
  about: string[];
  submissionWordRange?: [number, number];
  contactName: string;
  contactEmail: string;
  heroImagePath?: string;
  subscriptionTier?: SubscriptionTier;
};

export type Issue = {
  id: string;
  journalSlug: string;
  slug: string;
  volume: number;
  issue: number;
  year: number;
  publishedAt?: string;
  title?: string;
  themeBlurb?: string;
  /** True once an admin has uploaded a PDF into the private bucket. */
  hasPdf: boolean;
  pdfSizeKb?: number;
  available: boolean;
  coverImagePath?: string;
};

export type Article = {
  id: string;
  slug: string;
  issueId: string;
  title: string;
  authors: string[];
  /** "University, Country" per author, same order; "" when not given. */
  affiliations: string[];
  abstract?: string;
  pages?: string;
  doi?: string;
  type: ArticleType;
  accessLevel: AccessLevel;
  /** True once a per-article PDF has been uploaded (sold individually). */
  hasPdf: boolean;
};

export type Book = {
  slug: string;
  title: string;
  subtitle?: string;
  editors?: string[];
  authors?: string[];
  isbnEbook?: string;
  isbnPrint?: string;
  pricePounds?: number;
  buyUrl?: string;
  pages?: number;
  publishedAt?: string;
  series?: string;
  overview: string;
  contents?: { title: string; authors: string }[];
  editorBios?: string[];
  coverImagePath?: string;
  status: "available" | "forthcoming";
};

export type Editor = {
  id: string;
  name: string;
  honorific?: string;
  title?: string;
  affiliation: string;
  country?: string;
  role: EditorRole;
  journalSlug: string;
  bio?: string;
  photoPath?: string;
};

export type FeaturedEditor = {
  id: string;
  name: string;
  role: string;
  affiliation: string;
  photoPath?: string;
};

export type PrizeMeta = {
  name: string;
  awardedBy: string;
  announcedIn: string;
  description: string[];
};

export type PrizeWinner = {
  year: number;
  authors: string[];
  articleTitle: string;
  citation: string;
  /** Pre-built path to the winning article, or undefined if unlinked. */
  articleHref?: string;
};

export type SiteSettings = {
  name: string;
  legalName: string;
  url: string;
  tagline: string;
  mission: string[];
  contact: { submissions: string };
};

export type PageContent = {
  key: string;
  intro: string;
  sections: {
    heading: string;
    body: string[];
    attachments?: { label: string; url: string }[];
  }[];
};

// --- Pure helpers (moved here from src/content/issues.ts) ----------------

export function issueLabel(issue: Pick<Issue, "volume" | "issue">): string {
  return `Vol. ${issue.volume}, Issue ${issue.issue}`;
}

export function issueSlug(issue: Pick<Issue, "volume" | "issue">): string {
  return `v${issue.volume}-i${issue.issue}`;
}

// --- Role labels (moved here from src/content/schemas.ts) ----------------

export const EDITOR_ROLE_LABEL: Record<EditorRole, string> = {
  "editor-in-chief": "Editor in Chief",
  "deputy-editor-in-chief": "Deputy Editor in Chief",
  associate: "Associate Editor",
  assistant: "Assistant Editor",
  "book-reviews-editor": "Book Reviews Editor",
  "editorial-board": "Editorial Board",
};

export const EDITOR_ROLE_LABEL_PLURAL: Record<EditorRole, string> = {
  "editor-in-chief": "Editor in Chief",
  "deputy-editor-in-chief": "Deputy Editors in Chief",
  associate: "Associate Editors",
  assistant: "Assistant Editors",
  "book-reviews-editor": "Book Reviews Editor",
  "editorial-board": "Editorial Board",
};

export const EDITOR_ROLE_ORDER: EditorRole[] = [
  "editor-in-chief",
  "deputy-editor-in-chief",
  "associate",
  "assistant",
  "book-reviews-editor",
  "editorial-board",
];
