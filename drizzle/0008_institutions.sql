CREATE TABLE "institution_domain" (
	"domain" text PRIMARY KEY NOT NULL,
	"institutionId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institution" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"country" text NOT NULL,
	"website" text,
	"department" text,
	"estimatedReaders" integer,
	"contactUserId" text,
	"contactEmail" text NOT NULL,
	"contactName" text NOT NULL,
	"contactRole" text NOT NULL,
	"contactPhone" text,
	"tier" text DEFAULT 'all' NOT NULL,
	"stripeCustomerId" text,
	"stripeSubscriptionId" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"trialEndsAt" timestamp with time zone,
	"paidUntil" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedBy" text,
	CONSTRAINT "institution_stripeSubscriptionId_unique" UNIQUE("stripeSubscriptionId")
);
--> statement-breakpoint
CREATE TABLE "trial_email" (
	"stripeSubscriptionId" text NOT NULL,
	"kind" text NOT NULL,
	"sentAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trial_email_stripeSubscriptionId_kind_pk" PRIMARY KEY("stripeSubscriptionId","kind")
);
--> statement-breakpoint
ALTER TABLE "institution_domain" ADD CONSTRAINT "institution_domain_institutionId_institution_id_fk" FOREIGN KEY ("institutionId") REFERENCES "public"."institution"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institution" ADD CONSTRAINT "institution_contactUserId_user_id_fk" FOREIGN KEY ("contactUserId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "institution_domain_institution_idx" ON "institution_domain" USING btree ("institutionId");