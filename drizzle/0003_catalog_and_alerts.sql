CREATE TABLE "coffee_type" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kg_per_unit" numeric NOT NULL,
	"only_coffee_type" text,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "unit_kg_per_unit_positive" CHECK ("unit"."kg_per_unit" > 0)
);
--> statement-breakpoint
CREATE TABLE "yield_table_row" (
	"version" integer NOT NULL,
	"fr" integer NOT NULL,
	"kg_excelso" numeric NOT NULL,
	"kg_pasilla" numeric NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_by" text,
	CONSTRAINT "yield_table_row_version_fr_pk" PRIMARY KEY("version","fr")
);
--> statement-breakpoint
CREATE TABLE "alert" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value_date" date NOT NULL,
	"horizon_days" integer NOT NULL,
	"use" text NOT NULL,
	"outcome" text NOT NULL,
	"probability" numeric,
	"no_signal_reason" text,
	"base_rate" numeric,
	"rule_id" uuid,
	"backtest_run_id" uuid,
	"valid_until" date NOT NULL,
	"observed_result" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_value_date_horizon_use_key" UNIQUE("value_date","horizon_days","use")
);
--> statement-breakpoint
CREATE TABLE "alert_seen" (
	"user_email" text NOT NULL,
	"alert_id" uuid NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_seen_user_email_alert_id_pk" PRIMARY KEY("user_email","alert_id")
);
--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_only_coffee_type_coffee_type_code_fk" FOREIGN KEY ("only_coffee_type") REFERENCES "public"."coffee_type"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alert_seen" ADD CONSTRAINT "alert_seen_alert_id_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."alert"("id") ON DELETE cascade ON UPDATE no action;