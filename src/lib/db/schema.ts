import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// --- NextAuth core tables (Drizzle adapter schema) ---
//
// Note: `user` and the camelCase column names are quoted by Drizzle, so they
// work despite `user` being a reserved word in Postgres. Hand-written SQL run
// against this database must quote them too: SELECT * FROM "user".
// The names must stay exactly as they are — @auth/drizzle-adapter expects them.

/**
 * user   — ordinary reader; pays by subscription or one-off purchase.
 * editor — editorial staff; reads everything without paying, edits nothing.
 * admin  — everything an editor can read, plus the /admin dashboard.
 *
 * Ordered by privilege; see ROLE_RANK in src/lib/roles.ts.
 */
export type UserRole = "user" | "editor" | "admin";

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", {
    mode: "date",
    withTimezone: true,
  }),
  image: text("image"),
  stripeCustomerId: text("stripeCustomerId"),
  role: text("role").$type<UserRole>().notNull().default("user"),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<"oauth" | "email" | "oidc" | "webauthn">().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    // Unix seconds, as returned by OAuth providers — not a timestamp column.
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (a) => [primaryKey({ columns: [a.provider, a.providerAccountId] })],
);

export const sessions = pgTable(
  "session",
  {
    sessionToken: text("sessionToken").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", {
      mode: "date",
      withTimezone: true,
    }).notNull(),
  },
  (s) => [index("session_userId_idx").on(s.userId)],
);

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })],
);

// --- Password sign-in (ours, not Auth.js's) ---

/**
 * Deliberately NOT a column on `user`: Auth.js loads that whole row into the
 * session object, which is one careless change away from the browser.
 */
export const passwords = pgTable("password", {
  userId: text("userId")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  hash: text("hash").notNull(),
  /**
   * Set only on a one-time password we generated and emailed to a reader an
   * admin added. It works once, until this date; the row is deleted when used.
   */
  temporaryUntil: timestamp("temporaryUntil", {
    mode: "date",
    withTimezone: true,
  }),
  updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type AuthAttemptKind = "password" | "link";

/** Rate limiting. `key` is a hashed email or IP; rows live 15 minutes. */
export const authAttempts = pgTable(
  "authAttempt",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").$type<AuthAttemptKind>().notNull(),
    key: text("key").notNull(),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (a) => [index("authAttempt_lookup_idx").on(a.kind, a.key, a.createdAt)],
);

// --- Subscriptions ---

export type SubscriptionTier = "ltims" | "iilga" | "all";
export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid";

export const subscriptions = pgTable(
  "subscription",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stripeCustomerId: text("stripeCustomerId").notNull(),
    stripeSubscriptionId: text("stripeSubscriptionId").notNull().unique(),
    stripePriceId: text("stripePriceId").notNull(),
    status: text("status").$type<SubscriptionStatus>().notNull(),
    tier: text("tier").$type<SubscriptionTier>().notNull(),
    currentPeriodEnd: timestamp("currentPeriodEnd", {
      mode: "date",
      withTimezone: true,
    }),
    cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").notNull().default(false),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // getActiveSubscriptionsForUser() runs on every gated article render.
  (s) => [index("subscription_userId_status_idx").on(s.userId, s.status)],
);

// --- Institutions --------------------------------------------------------
//
// A university or library whose people read by signing in with an address at
// its domain. Separate from `subscription`, whose userId means one person.

/** "pending" until Stripe's webhook confirms the trial; then Stripe's status. */
export type InstitutionStatus = "pending" | SubscriptionStatus | "paused";

export const institutions = pgTable("institution", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  country: text("country").notNull(),
  website: text("website"),
  department: text("department"),
  estimatedReaders: integer("estimatedReaders"),
  contactUserId: text("contactUserId").references(() => users.id, {
    onDelete: "set null",
  }),
  contactEmail: text("contactEmail").notNull(),
  contactName: text("contactName").notNull(),
  contactRole: text("contactRole").notNull(),
  contactPhone: text("contactPhone"),
  tier: text("tier").$type<SubscriptionTier>().notNull().default("all"),
  stripeCustomerId: text("stripeCustomerId"),
  stripeSubscriptionId: text("stripeSubscriptionId").unique(),
  status: text("status").$type<InstitutionStatus>().notNull().default("pending"),
  trialEndsAt: timestamp("trialEndsAt", { mode: "date", withTimezone: true }),
  /**
   * What the Stripe subscription costs a year. 0 for the first trials, which
   * took no card, so "above 0" means payment is set up.
   */
  pricePence: integer("pricePence").notNull().default(0),
  currentPeriodStart: timestamp("currentPeriodStart", {
    mode: "date",
    withTimezone: true,
  }),
  currentPeriodEnd: timestamp("currentPeriodEnd", {
    mode: "date",
    withTimezone: true,
  }),
  cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").notNull().default(false),
  /** Set by an admin for institutions that pay by invoice instead of card. */
  paidUntil: timestamp("paidUntil", { mode: "date", withTimezone: true }),
  createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedBy: text("updatedBy"),
});

/** The primary key is what limits a domain to one institution, and one trial. */
export const institutionDomains = pgTable(
  "institution_domain",
  {
    domain: text("domain").primaryKey(), // lowercase
    institutionId: uuid("institutionId")
      .notNull()
      .references(() => institutions.id, { onDelete: "cascade" }),
  },
  (d) => [index("institution_domain_institution_idx").on(d.institutionId)],
);

/**
 * Who may open an institution's dashboard. Held by email address, so someone
 * can be added before they have an account; it only counts once they have
 * confirmed that address (src/lib/institution-admins.ts).
 */
export const institutionAdmins = pgTable(
  "institution_admin",
  {
    institutionId: uuid("institutionId")
      .notNull()
      .references(() => institutions.id, { onDelete: "cascade" }),
    email: text("email").notNull(), // lowercase
    addedBy: text("addedBy"),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (a) => [
    primaryKey({ columns: [a.institutionId, a.email] }),
    index("institution_admin_email_idx").on(a.email),
  ],
);

/** Which trial emails have gone out, so none is ever sent twice. */
export const trialEmails = pgTable(
  "trial_email",
  {
    stripeSubscriptionId: text("stripeSubscriptionId").notNull(),
    kind: text("kind").notNull(),
    sentAt: timestamp("sentAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.stripeSubscriptionId, t.kind] })],
);

// --- One-off purchases ---------------------------------------------------
//
// Separate from `subscription`: a subscription grants a whole journal for as
// long as it runs, whereas a purchase grants one article or one issue forever.
// Both are checked when deciding access — either is sufficient.

export type PurchaseItemType = "article" | "issue";
export type PurchaseStatus = "pending" | "paid" | "refunded";

/**
 * Access given without a payment: readers carried over from the old site's
 * membership plugin (Hound), or anyone an admin chooses to give access to.
 * Created only by admin actions and scripts, never by anything the browser
 * sends. Checked alongside subscriptions wherever a journal is gated.
 */
export const accessGrants = pgTable(
  "access_grant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tier: text("tier").$type<SubscriptionTier>().notNull(),
    /** False for readers added in /admin: they read on the site, no PDFs. */
    canDownload: boolean("canDownload").notNull().default(true),
    /** "hound-import" for the migration, "admin" for grants made in /admin. */
    source: text("source").notNull(),
    note: text("note"),
    startsAt: timestamp("startsAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Null means no end date. Ending a grant sets this to now. */
    endsAt: timestamp("endsAt", { mode: "date", withTimezone: true }),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (g) => [index("access_grant_user_idx").on(g.userId)],
);

export type AccessGrant = typeof accessGrants.$inferSelect;

export const purchases = pgTable(
  "purchase",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("itemType").$type<PurchaseItemType>().notNull(),
    /** article.id or issue.id. Not an FK: a purchase must survive the item
     *  being deleted, or a refund dispute has no record to point at. */
    itemId: text("itemId").notNull(),
    stripeCheckoutSessionId: text("stripeCheckoutSessionId").notNull().unique(),
    stripePaymentIntentId: text("stripePaymentIntentId"),
    amountPence: integer("amountPence").notNull(),
    currency: text("currency").notNull().default("gbp"),
    status: text("status").$type<PurchaseStatus>().notNull().default("pending"),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // Every gated render asks "has this user paid for this item?".
  (p) => [
    index("purchase_user_item_idx").on(p.userId, p.itemType, p.itemId),
    index("purchase_user_status_idx").on(p.userId, p.status),
  ],
);

// --- Assets (Cloudflare R2) ---------------------------------------------

export type AssetVisibility = "public" | "private";
/** "pending" until the browser's direct PUT is confirmed by a HEAD check. */
export type AssetStatus = "pending" | "ready";

export const assets = pgTable(
  "asset",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visibility: text("visibility").$type<AssetVisibility>().notNull(),
    bucket: text("bucket").notNull(),
    key: text("key").notNull(),
    contentType: text("contentType").notNull(),
    sizeBytes: integer("sizeBytes"),
    originalFilename: text("originalFilename"),
    status: text("status").$type<AssetStatus>().notNull().default("pending"),
    uploadedByUserId: text("uploadedByUserId").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (a) => [uniqueIndex("asset_bucket_key_idx").on(a.bucket, a.key)],
);

// --- Content -------------------------------------------------------------
//
// Every content table carries `position`. Order is load-bearing throughout
// this site — the featured book, the numbered article table of contents and
// its prev/next links, and editor order within each role all come from array
// position in the current TypeScript modules. A SELECT without ORDER BY
// returns rows in whatever order Postgres likes, which will look correct in
// development and go wrong in production after the first UPDATE.
//
// Image columns come in pairs: the legacy `*Path` (a /images/... string that
// still works) and the new `*AssetId`. Readers prefer the asset and fall back
// to the path, so nothing has to be re-uploaded for the migration to ship.

/**
 * Who last saved a row from /admin, and when. `updatedBy` is the admin's
 * email as plain text, not a foreign key, so the record survives the account
 * being removed. Null means no admin has saved the row since this column was
 * added (it came from the import), not that it was never edited.
 */
function lastSaved() {
  return {
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true }),
    updatedBy: text("updatedBy"),
  };
}

export const journals = pgTable("journal", {
  slug: text("slug").primaryKey(),
  shortCode: text("shortCode").notNull().unique(),
  // The journal's part of every public URL, /journals/<urlCode>/... Its own
  // column, not lower(shortCode), so editing the displayed code in admin can
  // never move the journal's addresses. Not editable in admin.
  urlCode: text("urlCode").notNull().unique(),
  title: text("title").notNull(),
  tagline: text("tagline").notNull(),
  printIssn: text("printIssn"),
  onlineIssn: text("onlineIssn"),
  frequency: text("frequency"),
  established: integer("established"),
  scope: jsonb("scope").$type<string[]>().notNull().default([]),
  about: jsonb("about").$type<string[]>().notNull().default([]),
  submissionWordMin: integer("submissionWordMin"),
  submissionWordMax: integer("submissionWordMax"),
  contactName: text("contactName").notNull(),
  contactEmail: text("contactEmail").notNull(),
  heroImagePath: text("heroImagePath"),
  heroImageAssetId: uuid("heroImageAssetId").references(() => assets.id, {
    onDelete: "set null",
  }),
  // Replaces the hardcoded slug check in tierForJournalSlug(); without this a
  // journal created in the admin UI could never be gated.
  subscriptionTier: text("subscriptionTier").$type<SubscriptionTier>(),
  published: boolean("published").notNull().default(true),
  position: integer("position").notNull().default(0),
  updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedBy: text("updatedBy"),
});

export const issues = pgTable(
  "issue",
  {
    id: text("id").primaryKey(), // e.g. "ltims-v1-i1"
    journalSlug: text("journalSlug")
      .notNull()
      .references(() => journals.slug, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    slug: text("slug").notNull(), // "v1-i1" — persisted, never re-derived
    volume: integer("volume").notNull(),
    issue: integer("issue").notNull(),
    year: integer("year").notNull(),
    publishedAt: text("publishedAt"), // ISO date string, as today
    title: text("title"),
    themeBlurb: text("themeBlurb"),
    // Private bucket. Replaces the dead pdfPath ("/pdfs/*.pdf", never existed).
    pdfAssetId: uuid("pdfAssetId").references(() => assets.id, {
      onDelete: "set null",
    }),
    pdfSizeKb: integer("pdfSizeKb"),
    coverImagePath: text("coverImagePath"),
    coverImageAssetId: uuid("coverImageAssetId").references(() => assets.id, {
      onDelete: "set null",
    }),
    available: boolean("available").notNull().default(true),
    position: integer("position").notNull().default(0),
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedBy: text("updatedBy"),
  },
  (i) => [
    uniqueIndex("issue_journal_slug_idx").on(i.journalSlug, i.slug),
    uniqueIndex("issue_journal_vol_iss_idx").on(
      i.journalSlug,
      i.volume,
      i.issue,
    ),
  ],
);

export type ArticleType = "article" | "book-review" | "editorial";
export type AccessLevel = "open" | "subscriber";

export const articles = pgTable(
  "article",
  {
    id: text("id").primaryKey(),
    issueId: text("issueId")
      .notNull()
      .references(() => issues.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    // Persisted, never re-derived from the title: the current slugs come from
    // slugify(title).slice(0, 80) at import time and are live URLs.
    slug: text("slug").notNull(),
    // Every slug this article has had before its current one. Each was a live
    // URL, so the article page redirects any of them to the current address.
    previousSlugs: jsonb("previousSlugs").$type<string[]>().notNull().default([]),
    title: text("title").notNull(),
    authors: jsonb("authors").$type<string[]>().notNull().default([]),
    // Institution and country of each author, in the order of `authors`. ""
    // where the article gives none; may be shorter than `authors`.
    affiliations: jsonb("affiliations").$type<string[]>().notNull().default([]),
    abstract: text("abstract"),
    pages: text("pages"),
    doi: text("doi"),
    type: text("type").$type<ArticleType>().notNull().default("article"),
    accessLevel: text("accessLevel")
      .$type<AccessLevel>()
      .notNull()
      .default("subscriber"),
    // Per-article PDF, private bucket. The old site sells these individually
    // (£20 each) alongside the full issue, so each article has its own file.
    pdfAssetId: uuid("pdfAssetId").references(() => assets.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull().default(0),
    updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedBy: text("updatedBy"),
  },
  (a) => [
    // The TS slugify has no uniqueness guard; this makes a collision loud.
    uniqueIndex("article_issue_slug_idx").on(a.issueId, a.slug),
    index("article_issue_position_idx").on(a.issueId, a.position),
  ],
);

export const books = pgTable("book", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  editors: jsonb("editors").$type<string[]>(),
  authors: jsonb("authors").$type<string[]>(),
  isbnEbook: text("isbnEbook"),
  isbnPrint: text("isbnPrint"),
  pricePounds: integer("pricePounds"),
  /** Stripe payment link. Books are fulfilled by hand, so no access grant. */
  buyUrl: text("buyUrl"),
  pages: integer("pages"),
  publishedAt: text("publishedAt"),
  series: text("series"),
  overview: text("overview").notNull(),
  contents: jsonb("contents").$type<{ title: string; authors: string }[]>(),
  editorBios: jsonb("editorBios").$type<string[]>(),
  coverImagePath: text("coverImagePath"),
  coverImageAssetId: uuid("coverImageAssetId").references(() => assets.id, {
    onDelete: "set null",
  }),
  status: text("status")
    .$type<"available" | "forthcoming">()
    .notNull()
    .default("available"),
  featured: boolean("featured").notNull().default(false), // replaces books[0]
  position: integer("position").notNull().default(0),
  updatedAt: timestamp("updatedAt", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedBy: text("updatedBy"),
});

export type EditorRole =
  | "editor-in-chief"
  | "deputy-editor-in-chief"
  | "associate"
  | "assistant"
  | "book-reviews-editor"
  | "editorial-board";

/** The 69-person per-journal boards shown on /journals/[slug]. */
export const editors = pgTable(
  "editor",
  {
    id: text("id").primaryKey(), // "<journalSlug>-<slugified-name>", persisted
    journalSlug: text("journalSlug")
      .notNull()
      .references(() => journals.slug, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    name: text("name").notNull(),
    honorific: text("honorific"),
    title: text("title"),
    affiliation: text("affiliation").notNull(),
    country: text("country"),
    role: text("role").$type<EditorRole>().notNull(),
    bio: text("bio"),
    photoPath: text("photoPath"),
    photoAssetId: uuid("photoAssetId").references(() => assets.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull().default(0),
    ...lastSaved(),
  },
  (e) => [
    index("editor_journal_role_position_idx").on(
      e.journalSlug,
      e.role,
      e.position,
    ),
  ],
);

/**
 * The three people on /editorial-team. Deliberately a separate table, not a
 * flag on `editors`: only one of the three exists in the per-journal boards,
 * and their role labels ("Managing Editor", "Editor") are free text that is
 * not part of EditorRole.
 */
export const featuredEditors = pgTable("featured_editor", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  affiliation: text("affiliation").notNull(),
  photoPath: text("photoPath"),
  photoAssetId: uuid("photoAssetId").references(() => assets.id, {
    onDelete: "set null",
  }),
  position: integer("position").notNull().default(0),
  ...lastSaved(),
});

// --- Prize ---------------------------------------------------------------

export const prizeMeta = pgTable("prize_meta", {
  id: text("id").primaryKey().default("default"), // singleton row
  name: text("name").notNull(),
  awardedBy: text("awardedBy").notNull(),
  announcedIn: text("announcedIn").notNull(),
  description: jsonb("description").$type<string[]>().notNull().default([]),
  ...lastSaved(),
});

export const prizeWinners = pgTable("prize_winner", {
  id: uuid("id").primaryKey().defaultRandom(),
  year: integer("year").notNull().unique(),
  authors: jsonb("authors").$type<string[]>().notNull().default([]),
  articleTitle: text("articleTitle").notNull(),
  citation: text("citation").notNull(),
  // A real FK, replacing the free-text articleSlug that the prize page
  // currently turns into a hand-built URL.
  articleId: text("articleId").references(() => articles.id, {
    onDelete: "set null",
  }),
  position: integer("position").notNull().default(0),
  ...lastSaved(),
});

// --- Site copy and long-form pages ---------------------------------------

export const siteSettings = pgTable("site_setting", {
  id: text("id").primaryKey().default("default"), // singleton row
  name: text("name").notNull(),
  legalName: text("legalName").notNull(),
  url: text("url").notNull(),
  tagline: text("tagline").notNull(),
  mission: jsonb("mission").$type<string[]>().notNull().default([]),
  contactSubmissions: text("contactSubmissions").notNull(),
  ...lastSaved(),
});

export const pages = pgTable("page", {
  key: text("key").primaryKey(), // "author-info"
  intro: text("intro").notNull(),
  ...lastSaved(),
});

export type PageAttachment = { label: string; url: string };

export const pageSections = pgTable(
  "page_section",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageKey: text("pageKey")
      .notNull()
      .references(() => pages.key, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    heading: text("heading").notNull(),
    body: jsonb("body").$type<string[]>().notNull().default([]),
    /** Download buttons shown under the section, e.g. a style guide PDF. */
    attachments: jsonb("attachments")
      .$type<PageAttachment[]>()
      .notNull()
      .default([]),
    position: integer("position").notNull().default(0),
    ...lastSaved(),
  },
  (s) => [index("page_section_page_position_idx").on(s.pageKey, s.position)],
);

// --- Inferred types ------------------------------------------------------

export type User = typeof users.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Institution = typeof institutions.$inferSelect;
export type Purchase = typeof purchases.$inferSelect;
export type Asset = typeof assets.$inferSelect;
export type JournalRow = typeof journals.$inferSelect;
export type IssueRow = typeof issues.$inferSelect;
export type ArticleRow = typeof articles.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type EditorRow = typeof editors.$inferSelect;
export type FeaturedEditorRow = typeof featuredEditors.$inferSelect;
export type PrizeMetaRow = typeof prizeMeta.$inferSelect;
export type PrizeWinnerRow = typeof prizeWinners.$inferSelect;
export type SiteSettingsRow = typeof siteSettings.$inferSelect;
export type PageRow = typeof pages.$inferSelect;
export type PageSectionRow = typeof pageSections.$inferSelect;
