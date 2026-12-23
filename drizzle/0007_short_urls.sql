ALTER TABLE "article" ADD COLUMN "previousSlugs" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "journal" ADD COLUMN "urlCode" text;--> statement-breakpoint
UPDATE "journal" SET "urlCode" = lower("shortCode");--> statement-breakpoint
ALTER TABLE "journal" ALTER COLUMN "urlCode" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "journal" ADD CONSTRAINT "journal_urlCode_unique" UNIQUE("urlCode");
