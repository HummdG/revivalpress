CREATE TABLE "institution_admin" (
	"institutionId" uuid NOT NULL,
	"email" text NOT NULL,
	"addedBy" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "institution_admin_institutionId_email_pk" PRIMARY KEY("institutionId","email")
);
--> statement-breakpoint
ALTER TABLE "institution" ADD COLUMN "pricePence" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "institution" ADD COLUMN "currentPeriodStart" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "institution" ADD COLUMN "currentPeriodEnd" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "institution" ADD COLUMN "cancelAtPeriodEnd" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "institution_admin" ADD CONSTRAINT "institution_admin_institutionId_institution_id_fk" FOREIGN KEY ("institutionId") REFERENCES "public"."institution"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "institution_admin_email_idx" ON "institution_admin" USING btree ("email");--> statement-breakpoint
-- Whoever signed an institution up is its first administrator.
INSERT INTO "institution_admin" ("institutionId", "email")
SELECT "id", lower("contactEmail") FROM "institution"
ON CONFLICT DO NOTHING;
