CREATE TABLE "news_feed_status" (
	"feed_id" text PRIMARY KEY NOT NULL,
	"outlet" text NOT NULL,
	"status" text NOT NULL,
	"http_status" integer,
	"message" text,
	"checked_at" timestamp with time zone NOT NULL,
	"last_ok_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "news_item" (
	"url" text PRIMARY KEY NOT NULL,
	"id" text NOT NULL,
	"title" text NOT NULL,
	"outlet" text NOT NULL,
	"feed_id" text NOT NULL,
	"via" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"coffee" boolean NOT NULL,
	"captured_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "news_item_coffee_published_idx" ON "news_item" USING btree ("coffee","published_at");