import { sql } from "drizzle-orm";
import { boolean, date, integer, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// Plan §3.3. F0 ships the first three tables; F1 adds the rest.

export const roleEnum = pgEnum("role", ["ADMIN", "USER"]);

export const appUser = pgTable(
  "app_user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    role: roleEnum("role").notNull(),
    active: boolean("active").notNull().default(true),
    loadsDailyPrice: boolean("loads_daily_price").notNull().default(false),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("app_user_email_lower_key").on(sql`lower(${t.email})`)],
);

export const quote = pgTable(
  "quote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    indicator: text("indicator", { enum: ["FNC_FR94", "KC_CLOSE", "FNC_PASILLA"] }).notNull(),
    valueDate: date("value_date").notNull(),
    version: integer("version").notNull().default(1),
    // numeric is read and written as a string: no binary rounding.
    value: numeric("value").notNull(),
    unit: text("unit").notNull(),
    source: text("source", { enum: ["manual", "pdf_auto", "fnc_history"] }).notNull(),
    enteredBy: text("entered_by"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    filled: boolean("filled").notNull().default(false),
  },
  (t) => [uniqueIndex("quote_indicator_date_version_key").on(t.indicator, t.valueDate, t.version)],
);

export const trmRate = pgTable("trm_rate", {
  id: uuid("id").primaryKey().defaultRandom(),
  validFrom: date("valid_from").notNull().unique(),
  validTo: date("valid_to"),
  value: numeric("value").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});
