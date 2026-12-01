CREATE TABLE "import_batch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_by" text NOT NULL,
	"file_sha256" text NOT NULL,
	"rows" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "operation" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"operation_type" text NOT NULL,
	"coffee_type" text NOT NULL,
	"quantity" numeric NOT NULL,
	"unit" text NOT NULL,
	"kg" numeric NOT NULL,
	"fr" numeric NOT NULL,
	"fr_source" text NOT NULL,
	"yield_version" integer,
	"unit_price" numeric NOT NULL,
	"currency" text NOT NULL,
	"price_unit" text NOT NULL,
	"counterparty" text NOT NULL,
	"sale_type" text,
	"kc_usc_lb" numeric,
	"differential_usc_lb" numeric,
	"trm" numeric,
	"external_id" text,
	"support_document" text,
	"notes" text,
	"dedupe_key" text NOT NULL,
	"import_batch_id" uuid,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by" text,
	"void_reason" text
);
--> statement-breakpoint
CREATE TABLE "cost_structure" (
	"version" integer PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_by" text
);
--> statement-breakpoint
CREATE TABLE "pmp_result" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value_date" date NOT NULL,
	"contract_id" uuid NOT NULL,
	"contract_version" integer NOT NULL,
	"cost_version" integer NOT NULL,
	"coffee_type" text NOT NULL,
	"fr" integer NOT NULL,
	"quote_versions" jsonb NOT NULL,
	"inputs" jsonb NOT NULL,
	"inputs_hash" text NOT NULL,
	"result" jsonb NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pmp_result_contract_date_inputs_key" UNIQUE("contract_id","value_date","inputs_hash")
);
--> statement-breakpoint
CREATE TABLE "sale_contract" (
	"contract_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"value" jsonb NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_by" text,
	CONSTRAINT "sale_contract_contract_id_version_pk" PRIMARY KEY("contract_id","version")
);
--> statement-breakpoint
CREATE TABLE "user_band" (
	"value_date" date NOT NULL,
	"coffee_type" text NOT NULL,
	"fr" integer NOT NULL,
	"status" text NOT NULL,
	"low_cop_carga" integer,
	"step_cop_carga" integer NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	CONSTRAINT "user_band_value_date_coffee_type_fr_pk" PRIMARY KEY("value_date","coffee_type","fr")
);
--> statement-breakpoint
ALTER TABLE "operation" ADD CONSTRAINT "operation_coffee_type_coffee_type_code_fk" FOREIGN KEY ("coffee_type") REFERENCES "public"."coffee_type"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operation" ADD CONSTRAINT "operation_import_batch_id_import_batch_id_fk" FOREIGN KEY ("import_batch_id") REFERENCES "public"."import_batch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "operation_dedupe_key_active_key" ON "operation" USING btree ("dedupe_key") WHERE "operation"."voided_at" is null;--> statement-breakpoint
CREATE INDEX "operation_date_idx" ON "operation" USING btree ("date","id");