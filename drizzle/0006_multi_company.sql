-- Multi-company (plan v3, c.4). Hand-ordered: existing rows move into the initial company, none is dropped.
-- The whole file runs in the migrator's single transaction.
CREATE TABLE "company" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"nit" text,
	"profile" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"brand" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "company_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "company_coffee_type" (
	"company_id" uuid NOT NULL,
	"code" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "company_coffee_type_company_id_code_pk" PRIMARY KEY("company_id","code")
);
--> statement-breakpoint
CREATE TABLE "company_member" (
	"company_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" "role" NOT NULL,
	"loads_daily_price" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"invited_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_member_company_id_email_pk" PRIMARY KEY("company_id","email")
);
--> statement-breakpoint
CREATE TABLE "company_setting" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"provenance" jsonb,
	"edited_by" text,
	CONSTRAINT "company_setting_company_key_valid_from_key" UNIQUE("company_id","key","valid_from")
);
--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_email_key" UNIQUE("email");
--> statement-breakpoint
ALTER TABLE "app_user" ALTER COLUMN "role" SET DEFAULT 'USER';
--> statement-breakpoint
ALTER TABLE "company_coffee_type" ADD CONSTRAINT "company_coffee_type_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "company_coffee_type" ADD CONSTRAINT "company_coffee_type_code_coffee_type_code_fk" FOREIGN KEY ("code") REFERENCES "public"."coffee_type"("code") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "company_member" ADD CONSTRAINT "company_member_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "company_member" ADD CONSTRAINT "company_member_email_app_user_email_fk" FOREIGN KEY ("email") REFERENCES "public"."app_user"("email") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "company_setting" ADD CONSTRAINT "company_setting_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "company" ("slug", "name", "created_by") VALUES ('cafe-cali', 'Comercializadora de café', 'migration');
--> statement-breakpoint
INSERT INTO "company_member" ("company_id", "email", "role", "loads_daily_price")
SELECT (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali'), "email", "role", "loads_daily_price" FROM "app_user";
--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "audit_log" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "import_batch" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "import_batch" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "import_batch" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "operation" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "operation" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "operation" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "alert" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "alert" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "alert" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "alert_seen" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "alert_seen" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "alert_seen" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "cost_structure" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "cost_structure" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "cost_structure" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "pmp_result" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "pmp_result" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "pmp_result" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "sale_contract" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "sale_contract" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "sale_contract" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "user_band" ADD COLUMN "company_id" uuid;
--> statement-breakpoint
UPDATE "user_band" SET "company_id" = (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali');
--> statement-breakpoint
ALTER TABLE "user_band" ALTER COLUMN "company_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "import_batch" ADD CONSTRAINT "import_batch_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "operation" ADD CONSTRAINT "operation_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "alert" ADD CONSTRAINT "alert_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "alert_seen" ADD CONSTRAINT "alert_seen_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cost_structure" ADD CONSTRAINT "cost_structure_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "pmp_result" ADD CONSTRAINT "pmp_result_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sale_contract" ADD CONSTRAINT "sale_contract_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_band" ADD CONSTRAINT "user_band_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "alert" DROP CONSTRAINT "alert_value_date_horizon_use_key";
--> statement-breakpoint
ALTER TABLE "pmp_result" DROP CONSTRAINT "pmp_result_contract_date_inputs_key";
--> statement-breakpoint
ALTER TABLE "sale_contract" DROP CONSTRAINT "sale_contract_contract_id_version_pk";
--> statement-breakpoint
ALTER TABLE "user_band" DROP CONSTRAINT "user_band_value_date_coffee_type_fr_pk";
--> statement-breakpoint
DROP INDEX "operation_dedupe_key_active_key";
--> statement-breakpoint
DROP INDEX "operation_date_idx";
--> statement-breakpoint
ALTER TABLE "cost_structure" DROP CONSTRAINT "cost_structure_pkey";
--> statement-breakpoint
ALTER TABLE "cost_structure" ADD CONSTRAINT "cost_structure_company_id_version_pk" PRIMARY KEY("company_id","version");
--> statement-breakpoint
ALTER TABLE "sale_contract" ADD CONSTRAINT "sale_contract_company_contract_version_pk" PRIMARY KEY("company_id","contract_id","version");
--> statement-breakpoint
ALTER TABLE "user_band" ADD CONSTRAINT "user_band_company_date_type_fr_pk" PRIMARY KEY("company_id","value_date","coffee_type","fr");
--> statement-breakpoint
CREATE UNIQUE INDEX "operation_dedupe_key_active_key" ON "operation" USING btree ("company_id","dedupe_key") WHERE "operation"."voided_at" is null;
--> statement-breakpoint
CREATE INDEX "operation_date_idx" ON "operation" USING btree ("company_id","date","id");
--> statement-breakpoint
ALTER TABLE "alert" ADD CONSTRAINT "alert_company_value_date_horizon_use_key" UNIQUE("company_id","value_date","horizon_days","use");
--> statement-breakpoint
ALTER TABLE "pmp_result" ADD CONSTRAINT "pmp_result_company_contract_date_inputs_key" UNIQUE("company_id","contract_id","value_date","inputs_hash");
--> statement-breakpoint
INSERT INTO "company_setting" ("company_id", "key", "value", "valid_from", "provenance", "edited_by")
SELECT (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali'), "key", "value", "valid_from", "provenance", "edited_by" FROM "setting" WHERE "key" <> 'market.sources';
--> statement-breakpoint
DELETE FROM "setting" WHERE "key" <> 'market.sources';
--> statement-breakpoint
INSERT INTO "company_coffee_type" ("company_id", "code")
SELECT (SELECT "id" FROM "company" WHERE "slug" = 'cafe-cali'), "code" FROM "coffee_type";
