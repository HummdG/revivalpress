ALTER TABLE "article" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "editor" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "editor" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "featured_editor" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "featured_editor" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "issue" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "journal" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "page_section" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "page_section" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "page" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "page" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "prize_meta" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "prize_meta" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "prize_winner" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "prize_winner" ADD COLUMN "updatedBy" text;--> statement-breakpoint
ALTER TABLE "site_setting" ADD COLUMN "updatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_setting" ADD COLUMN "updatedBy" text;