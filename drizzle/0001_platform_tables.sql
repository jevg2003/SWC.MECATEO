CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "holiday" (
	"date" date PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"calendar_version" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw_capture" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"value_date" date,
	"bytes" "bytea" NOT NULL,
	"sha256" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "raw_capture_source_sha256_key" UNIQUE("source","sha256")
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"provenance" jsonb,
	"edited_by" text,
	CONSTRAINT "setting_key_valid_from_key" UNIQUE("key","valid_from")
);
--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "raw_capture_id" uuid;--> statement-breakpoint
ALTER TABLE "quote" ADD CONSTRAINT "quote_raw_capture_id_raw_capture_id_fk" FOREIGN KEY ("raw_capture_id") REFERENCES "public"."raw_capture"("id") ON DELETE no action ON UPDATE no action;