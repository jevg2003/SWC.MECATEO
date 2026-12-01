import { sql } from "drizzle-orm";
import { bigserial, boolean, check, customType, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, serial, text, timestamp, unique, uniqueIndex, uuid, vector } from "drizzle-orm/pg-core";
import { company, companyIdColumn } from "./company-schema";

// Plan §3.3. F0 shipped app_user/quote/trm_rate; F1-3 adds raw_capture, holiday, setting and audit_log.

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const roleEnum = pgEnum("role", ["ADMIN", "USER"]);

export const appUser = pgTable(
  "app_user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    /** Unused since multi-company: the role lives in company_member. Dropped by a later migration. */
    role: roleEnum("role").notNull().default("USER"),
    active: boolean("active").notNull().default(true),
    loadsDailyPrice: boolean("loads_daily_price").notNull().default(false),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("app_user_email_lower_key").on(sql`lower(${t.email})`), unique("app_user_email_key").on(t.email)],
);

/** The role is per company: the same person can be ADMIN in one and USER in another. */
export const companyMember = pgTable(
  "company_member",
  {
    companyId: companyIdColumn().notNull(),
    email: text("email")
      .notNull()
      .references(() => appUser.email, { onDelete: "cascade", onUpdate: "cascade" }),
    role: roleEnum("role").notNull(),
    loadsDailyPrice: boolean("loads_daily_price").notNull().default(false),
    active: boolean("active").notNull().default(true),
    invitedBy: text("invited_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.email] })],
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
    source: text("source", { enum: ["manual", "pdf_auto", "fnc_history", "api_kc"] }).notNull(),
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

/** Versioned settings: a change inserts a row with a new valid_from, never overwrites (plan §3.3). Only the global keys. */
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

/** The same, for the keys each company owns. */
export const companySetting = pgTable(
  "company_setting",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    provenance: jsonb("provenance"),
    editedBy: text("edited_by"),
  },
  (t) => [unique("company_setting_company_key_valid_from_key").on(t.companyId, t.key, t.validFrom)],
);

/** Insert-only (plan §11). */
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  /** Null for platform events: market data and the global catalog. */
  companyId: companyIdColumn(),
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
  cupScore: numeric("cup_score"),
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

export const companyCoffeeType = pgTable(
  "company_coffee_type",
  {
    companyId: companyIdColumn().notNull(),
    code: text("code")
      .notNull()
      .references(() => coffeeType.code, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.code] })],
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

// F3 operations (DEC-07). `coffee_type` has no cascade: a type in use can only be deactivated.
export const importBatch = pgTable("import_batch", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: companyIdColumn().notNull(),
  createdBy: text("created_by").notNull(),
  fileSha256: text("file_sha256").notNull(),
  /** The valid rows, normalised; validated again on read. */
  rows: jsonb("rows").notNull(),
  summary: jsonb("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
});

export const operation = pgTable(
  "operation",
  {
    id: serial("id").primaryKey(),
    companyId: companyIdColumn().notNull(),
    date: date("date").notNull(),
    operationType: text("operation_type", { enum: ["COMPRA", "VENTA"] }).notNull(),
    coffeeType: text("coffee_type").notNull().references(() => coffeeType.code),
    // As entered (original unit) and normalised to kg.
    quantity: numeric("quantity").notNull(),
    unit: text("unit", { enum: ["KG", "CARGA", "ARROBA", "SACO_70", "LB"] }).notNull(),
    kg: numeric("kg").notNull(),
    fr: numeric("fr").notNull(),
    frSource: text("fr_source", { enum: ["row", "base"] }).notNull(),
    /** yield_table_row.version in force when the operation was registered. */
    yieldVersion: integer("yield_version"),
    unitPrice: numeric("unit_price").notNull(),
    currency: text("currency", { enum: ["COP", "USD"] }).notNull(),
    priceUnit: text("price_unit", { enum: ["CARGA", "KG", "ARROBA", "LB", "USC_LB"] }).notNull(),
    counterparty: text("counterparty").notNull(),
    saleType: text("sale_type", { enum: ["INTERNACIONAL", "NACIONAL"] }),
    kcUscLb: numeric("kc_usc_lb"),
    differentialUscLb: numeric("differential_usc_lb"),
    trm: numeric("trm"),
    cupScore: numeric("cup_score"),
    externalId: text("external_id"),
    supportDocument: text("support_document"),
    notes: text("notes"),
    dedupeKey: text("dedupe_key").notNull(),
    importBatchId: uuid("import_batch_id").references(() => importBatch.id),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: text("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    uniqueIndex("operation_dedupe_key_active_key").on(t.companyId, t.dedupeKey).where(sql`${t.voidedAt} is null`),
    index("operation_date_idx").on(t.companyId, t.date, t.id),
  ],
);

export { company };
export * from "../signals/schema";
export * from "../pricing/schema";
export * from "../history/schema";

// RAG (plan v3 d.4): originals and vectors live in this database. Global coffee knowledge is not indexed yet,
// so every document belongs to a company.

export const document = pgTable(
  "document",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    audience: text("audience", { enum: ["ADMIN", "ALL"] }).notNull().default("ADMIN"),
    title: text("title").notNull(),
    mime: text("mime").notNull(),
    sha256: text("sha256").notNull(),
    content: bytea("content").notNull(),
    status: text("status", { enum: ["pending", "ready", "failed"] }).notNull().default("pending"),
    error: text("error"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("document_company_sha256_key").on(t.companyId, t.sha256)],
);

/** `company_id` and `audience` are copied here so the search filters the rows it ranks (exact search, no ANN index). */
export const documentChunk = pgTable(
  "document_chunk",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    companyId: companyIdColumn().notNull(),
    audience: text("audience", { enum: ["ADMIN", "ALL"] }).notNull(),
    ordinal: integer("ordinal").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: 384 }).notNull(),
    model: text("model").notNull(),
  },
  (t) => [unique("document_chunk_document_ordinal_key").on(t.documentId, t.ordinal), index("document_chunk_company_idx").on(t.companyId, t.audience)],
);

// Plan v3 (T-P1). Public media headlines, the same for every company: no company_id (c.2).
export const newsItem = pgTable(
  "news_item",
  {
    /** Canonical link: the dedupe key. */
    url: text("url").primaryKey(),
    /** `news:<hash of url>`, the id the screens use. */
    id: text("id").notNull(),
    /** Only title, outlet, date and link are kept (rights of the outlet). */
    title: text("title").notNull(),
    outlet: text("outlet").notNull(),
    feedId: text("feed_id").notNull(),
    via: text("via", { enum: ["rss", "google-news"] }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    /** Matches the default coffee terms: what the history chart marks and a limited list keeps first. */
    coffee: boolean("coffee").notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("news_item_coffee_published_idx").on(t.coffee, t.publishedAt)],
);

/** Result of the latest capture of each feed, so a failing source is shown and its data marked old. */
export const newsFeedStatus = pgTable("news_feed_status", {
  feedId: text("feed_id").primaryKey(),
  outlet: text("outlet").notNull(),
  status: text("status", { enum: ["ok", "error"] }).notNull(),
  httpStatus: integer("http_status"),
  message: text("message"),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  lastOkAt: timestamp("last_ok_at", { withTimezone: true }),
});

// Plan v3 (T-P7, DEC-08). Each company keeps its own competitors and what it learned about their prices.
export const competitor = pgTable(
  "competitor",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["referencia", "cooperativa", "comercializadora"] }).notNull(),
    url: text("url"),
    region: text("region"),
    active: boolean("active").notNull().default(true),
  },
  (t) => [unique("competitor_company_name_key").on(t.companyId, t.name)],
);

/** Insert-only: a correction is a new row. */
export const competitorPrice = pgTable(
  "competitor_price",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    competitorId: uuid("competitor_id")
      .notNull()
      .references(() => competitor.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    point: text("point"),
    coffeeType: text("coffee_type").notNull().references(() => coffeeType.code),
    price: numeric("price").notNull(),
    unit: text("unit", { enum: ["CARGA", "KG", "ARROBA"] }).notNull(),
    fr: numeric("fr"),
    sourceUrl: text("source_url"),
    confidence: text("confidence", { enum: ["oficial", "publicado", "reportado"] }).notNull(),
    origin: text("origin", { enum: ["AUTO", "MANUAL"] }).notNull(),
    enteredBy: text("entered_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("competitor_price_company_idx").on(t.companyId, t.date)],
);

// Automation plan, phases 1-2. All three are company-scoped.
/** One row per company and source: what the hourly check found. Overwritten on each run. */
export const dataHealth = pgTable(
  "data_health",
  {
    companyId: companyIdColumn().notNull(),
    source: text("source", { enum: ["fnc", "trm", "news", "band"] }).notNull(),
    state: text("state", { enum: ["ok", "late", "missing"] }).notNull(),
    detail: text("detail").notNull(),
    expectedOn: date("expected_on").notNull(),
    lastOkOn: date("last_ok_on"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "data_health_company_source_pk", columns: [t.companyId, t.source] })],
);

/** The daily summary. `evidence` holds every figure the text states. */
export const briefing = pgTable(
  "briefing",
  {
    companyId: companyIdColumn().notNull(),
    day: date("day").notNull(),
    text: text("text").notNull(),
    evidence: jsonb("evidence").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "briefing_company_day_pk", columns: [t.companyId, t.day] })],
);

/** What the assistant proposes. Nothing here is business data until a person applies it. */
export const aiProposal = pgTable(
  "ai_proposal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    kind: text("kind", { enum: ["operation", "competitor_price", "contract", "costs"] }).notNull(),
    payload: jsonb("payload").notNull(),
    evidence: jsonb("evidence").notNull(),
    status: text("status", { enum: ["pending", "applied", "rejected"] }).notNull().default("pending"),
    proposedBy: text("proposed_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_proposal_person_idx").on(t.companyId, t.proposedBy, t.createdAt)],
);
