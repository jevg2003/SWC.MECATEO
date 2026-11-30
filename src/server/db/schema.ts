import { sql } from "drizzle-orm";
import { bigserial, boolean, check, customType, date, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// Plan §3.3. F0 shipped app_user/quote/trm_rate; F1-3 adds raw_capture, holiday, setting and audit_log.

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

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
    rawCaptureId: uuid("raw_capture_id").references(() => rawCapture.id),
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

export const rawCapture = pgTable(
  "raw_capture",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    valueDate: date("value_date"),
    bytes: bytea("bytes").notNull(),
    sha256: text("sha256").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("raw_capture_source_sha256_key").on(t.source, t.sha256)],
);

export const holiday = pgTable("holiday", {
  date: date("date").primaryKey(),
  name: text("name").notNull(),
  calendarVersion: text("calendar_version").notNull(),
});

/** Versioned settings: a change inserts a row with a new valid_from, never overwrites (plan §3.3). */
export const setting = pgTable(
  "setting",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    provenance: jsonb("provenance"),
    editedBy: text("edited_by"),
  },
  (t) => [unique("setting_key_valid_from_key").on(t.key, t.validFrom)],
);

/** Insert-only (plan §11). */
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

// F2 catalog (DEC-03). F3 references coffee_type.code with a plain foreign key, so a type in use
// can only be deactivated.
export const coffeeType = pgTable("coffee_type", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
});

export const unit = pgTable(
  "unit",
  {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    kgPerUnit: numeric("kg_per_unit").notNull(),
    onlyCoffeeType: text("only_coffee_type").references(() => coffeeType.code),
    active: boolean("active").notNull().default(true),
  },
  (t) => [check("unit_kg_per_unit_positive", sql`${t.kgPerUnit} > 0`)],
);

/** One row per FR and version. A change inserts a whole new version; older rows are never touched. */
export const yieldTableRow = pgTable(
  "yield_table_row",
  {
    version: integer("version").notNull(),
    fr: integer("fr").notNull(),
    kgExcelso: numeric("kg_excelso").notNull(),
    kgPasilla: numeric("kg_pasilla").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    editedBy: text("edited_by"),
  },
  (t) => [primaryKey({ columns: [t.version, t.fr] })],
);

export * from "../signals/schema";
