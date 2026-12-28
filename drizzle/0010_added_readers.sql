ALTER TABLE "access_grant" ADD COLUMN "canDownload" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "password" ADD COLUMN "temporaryUntil" timestamp with time zone;