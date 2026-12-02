CREATE TABLE "competitor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"url" text,
	"region" text,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "competitor_company_name_key" UNIQUE("company_id","name")
);
--> statement-breakpoint
CREATE TABLE "competitor_price" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"competitor_id" uuid NOT NULL,
	"date" date NOT NULL,
	"point" text,
	"coffee_type" text NOT NULL,
	"price" numeric NOT NULL,
	"unit" text NOT NULL,
	"fr" numeric,
	"source_url" text,
	"confidence" text NOT NULL,
	"origin" text NOT NULL,
	"entered_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "competitor" ADD CONSTRAINT "competitor_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_price" ADD CONSTRAINT "competitor_price_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_price" ADD CONSTRAINT "competitor_price_competitor_id_competitor_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitor"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_price" ADD CONSTRAINT "competitor_price_coffee_type_coffee_type_code_fk" FOREIGN KEY ("coffee_type") REFERENCES "public"."coffee_type"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "competitor_price_company_idx" ON "competitor_price" USING btree ("company_id","date");--> statement-breakpoint
-- DEC-08 starting list, for the companies that exist now; each Administrator edits their own afterwards.
INSERT INTO "competitor" ("company_id", "name", "kind", "url", "region")
SELECT c.id, v.name, v.kind, v.url, v.region FROM "company" c CROSS JOIN (VALUES
  ('Almacafé / FNC por ciudad', 'referencia', 'https://federaciondecafeteros.org/wp/estadisticas-cafeteras/', NULL),
  ('Comité de Cafeteros de Antioquia', 'referencia', 'https://antioquia.federaciondecafeteros.org', 'Antioquia'),
  ('Cooperativa de Caficultores de los Andes', 'cooperativa', 'https://delosandescooperativa.com/caficultor', 'Antioquia'),
  ('Cadefihuila', 'cooperativa', 'https://cadefihuila.co', 'Huila'),
  ('Coocentral', 'cooperativa', NULL, 'Huila'),
  ('Olam Agro Colombia', 'comercializadora', NULL, NULL),
  ('Sucafina Colombia', 'comercializadora', NULL, NULL),
  ('Racafé', 'comercializadora', NULL, NULL),
  ('Sucden Colombia', 'comercializadora', NULL, NULL),
  ('Louis Dreyfus Company Colombia', 'comercializadora', NULL, NULL),
  ('Carcafé', 'comercializadora', NULL, NULL),
  ('Condor Specialty Coffee', 'comercializadora', NULL, NULL)
) AS v(name, kind, url, region)
ON CONFLICT DO NOTHING;
