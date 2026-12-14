CREATE TABLE "account" (
	"userId" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"providerAccountId" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "account_provider_providerAccountId_pk" PRIMARY KEY("provider","providerAccountId")
);
--> statement-breakpoint
CREATE TABLE "article" (
	"id" text PRIMARY KEY NOT NULL,
	"issueId" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"authors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"abstract" text,
	"pages" text,
	"doi" text,
	"type" text DEFAULT 'article' NOT NULL,
	"accessLevel" text DEFAULT 'subscriber' NOT NULL,
	"pdfAssetId" uuid,
	"position" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visibility" text NOT NULL,
	"bucket" text NOT NULL,
	"key" text NOT NULL,
	"contentType" text NOT NULL,
	"sizeBytes" integer,
	"originalFilename" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"uploadedByUserId" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "book" (
	"slug" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"editors" jsonb,
	"authors" jsonb,
	"isbnEbook" text,
	"isbnPrint" text,
	"pricePounds" integer,
	"pages" integer,
	"publishedAt" text,
	"series" text,
	"overview" text NOT NULL,
	"coverImagePath" text,
	"coverImageAssetId" uuid,
	"status" text DEFAULT 'available' NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editor" (
	"id" text PRIMARY KEY NOT NULL,
	"journalSlug" text NOT NULL,
	"name" text NOT NULL,
	"honorific" text,
	"title" text,
	"affiliation" text NOT NULL,
	"country" text,
	"role" text NOT NULL,
	"bio" text,
	"photoPath" text,
	"photoAssetId" uuid,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "featured_editor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"affiliation" text NOT NULL,
	"photoPath" text,
	"photoAssetId" uuid,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "issue" (
	"id" text PRIMARY KEY NOT NULL,
	"journalSlug" text NOT NULL,
	"slug" text NOT NULL,
	"volume" integer NOT NULL,
	"issue" integer NOT NULL,
	"year" integer NOT NULL,
	"publishedAt" text,
	"title" text,
	"themeBlurb" text,
	"pdfAssetId" uuid,
	"pdfSizeKb" integer,
	"coverImagePath" text,
	"coverImageAssetId" uuid,
	"available" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal" (
	"slug" text PRIMARY KEY NOT NULL,
	"shortCode" text NOT NULL,
	"title" text NOT NULL,
	"tagline" text NOT NULL,
	"printIssn" text,
	"onlineIssn" text,
	"frequency" text,
	"established" integer,
	"scope" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"about" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"submissionWordMin" integer,
	"submissionWordMax" integer,
	"contactName" text NOT NULL,
	"contactEmail" text NOT NULL,
	"heroImagePath" text,
	"heroImageAssetId" uuid,
	"subscriptionTier" text,
	"published" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_shortCode_unique" UNIQUE("shortCode")
);
--> statement-breakpoint
CREATE TABLE "page_section" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pageKey" text NOT NULL,
	"heading" text NOT NULL,
	"body" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page" (
	"key" text PRIMARY KEY NOT NULL,
	"intro" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prize_meta" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"name" text NOT NULL,
	"awardedBy" text NOT NULL,
	"announcedIn" text NOT NULL,
	"description" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prize_winner" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"year" integer NOT NULL,
	"authors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"articleTitle" text NOT NULL,
	"citation" text NOT NULL,
	"articleId" text,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "prize_winner_year_unique" UNIQUE("year")
);
--> statement-breakpoint
CREATE TABLE "purchase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" text NOT NULL,
	"itemType" text NOT NULL,
	"itemId" text NOT NULL,
	"stripeCheckoutSessionId" text NOT NULL,
	"stripePaymentIntentId" text,
	"amountPence" integer NOT NULL,
	"currency" text DEFAULT 'gbp' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_stripeCheckoutSessionId_unique" UNIQUE("stripeCheckoutSessionId")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"sessionToken" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_setting" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"name" text NOT NULL,
	"legalName" text NOT NULL,
	"url" text NOT NULL,
	"tagline" text NOT NULL,
	"mission" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"contactSubmissions" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"stripeCustomerId" text NOT NULL,
	"stripeSubscriptionId" text NOT NULL,
	"stripePriceId" text NOT NULL,
	"status" text NOT NULL,
	"tier" text NOT NULL,
	"currentPeriodEnd" timestamp with time zone,
	"cancelAtPeriodEnd" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_stripeSubscriptionId_unique" UNIQUE("stripeSubscriptionId")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"email" text,
	"emailVerified" timestamp with time zone,
	"image" text,
	"stripeCustomerId" text,
	"role" text DEFAULT 'user' NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verificationToken" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	CONSTRAINT "verificationToken_identifier_token_pk" PRIMARY KEY("identifier","token")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_issueId_issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_pdfAssetId_asset_id_fk" FOREIGN KEY ("pdfAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset" ADD CONSTRAINT "asset_uploadedByUserId_user_id_fk" FOREIGN KEY ("uploadedByUserId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book" ADD CONSTRAINT "book_coverImageAssetId_asset_id_fk" FOREIGN KEY ("coverImageAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editor" ADD CONSTRAINT "editor_journalSlug_journal_slug_fk" FOREIGN KEY ("journalSlug") REFERENCES "public"."journal"("slug") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "editor" ADD CONSTRAINT "editor_photoAssetId_asset_id_fk" FOREIGN KEY ("photoAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "featured_editor" ADD CONSTRAINT "featured_editor_photoAssetId_asset_id_fk" FOREIGN KEY ("photoAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_journalSlug_journal_slug_fk" FOREIGN KEY ("journalSlug") REFERENCES "public"."journal"("slug") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_pdfAssetId_asset_id_fk" FOREIGN KEY ("pdfAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_coverImageAssetId_asset_id_fk" FOREIGN KEY ("coverImageAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal" ADD CONSTRAINT "journal_heroImageAssetId_asset_id_fk" FOREIGN KEY ("heroImageAssetId") REFERENCES "public"."asset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_section" ADD CONSTRAINT "page_section_pageKey_page_key_fk" FOREIGN KEY ("pageKey") REFERENCES "public"."page"("key") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "prize_winner" ADD CONSTRAINT "prize_winner_articleId_article_id_fk" FOREIGN KEY ("articleId") REFERENCES "public"."article"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase" ADD CONSTRAINT "purchase_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "article_issue_slug_idx" ON "article" USING btree ("issueId","slug");--> statement-breakpoint
CREATE INDEX "article_issue_position_idx" ON "article" USING btree ("issueId","position");--> statement-breakpoint
CREATE UNIQUE INDEX "asset_bucket_key_idx" ON "asset" USING btree ("bucket","key");--> statement-breakpoint
CREATE INDEX "editor_journal_role_position_idx" ON "editor" USING btree ("journalSlug","role","position");--> statement-breakpoint
CREATE UNIQUE INDEX "issue_journal_slug_idx" ON "issue" USING btree ("journalSlug","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "issue_journal_vol_iss_idx" ON "issue" USING btree ("journalSlug","volume","issue");--> statement-breakpoint
CREATE INDEX "page_section_page_position_idx" ON "page_section" USING btree ("pageKey","position");--> statement-breakpoint
CREATE INDEX "purchase_user_item_idx" ON "purchase" USING btree ("userId","itemType","itemId");--> statement-breakpoint
CREATE INDEX "purchase_user_status_idx" ON "purchase" USING btree ("userId","status");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "subscription_userId_status_idx" ON "subscription" USING btree ("userId","status");