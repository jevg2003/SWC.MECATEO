import { date, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { companyIdColumn } from "../db/company-schema";

// F4 (plan §3.3). Relative imports only: drizzle-kit loads this file through src/server/db/schema.ts.

/** Immutable: an edit inserts the next version. */
export const costStructure = pgTable(
  "cost_structure",
  {
    companyId: companyIdColumn().notNull(),
    version: integer("version").notNull(),
    value: jsonb("value").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    editedBy: text("edited_by"),
  },
  (t) => [primaryKey({ name: "cost_structure_company_id_version_pk", columns: [t.companyId, t.version] })],
);

/** Immutable: an edit inserts the next version of the same contract_id. */
export const saleContract = pgTable(
  "sale_contract",
  {
    companyId: companyIdColumn().notNull(),
    contractId: uuid("contract_id").notNull(),
    version: integer("version").notNull(),
    value: jsonb("value").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    editedBy: text("edited_by"),
  },
  (t) => [primaryKey({ name: "sale_contract_company_contract_version_pk", columns: [t.companyId, t.contractId, t.version] })],
);

export const pmpResult = pgTable(
  "pmp_result",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    valueDate: date("value_date").notNull(),
    contractId: uuid("contract_id").notNull(),
    contractVersion: integer("contract_version").notNull(),
    costVersion: integer("cost_version").notNull(),
    coffeeType: text("coffee_type").notNull(),
    fr: integer("fr").notNull(),
    quoteVersions: jsonb("quote_versions").notNull(),
    inputs: jsonb("inputs").notNull(),
    inputsHash: text("inputs_hash").notNull(),
    result: jsonb("result").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("pmp_result_company_contract_date_inputs_key").on(t.companyId, t.contractId, t.valueDate, t.inputsHash)],
);

/** The only pricing data a USER can reach. Written once per day, type and FR; never updated. */
export const userBand = pgTable(
  "user_band",
  {
    companyId: companyIdColumn().notNull(),
    valueDate: date("value_date").notNull(),
    coffeeType: text("coffee_type").notNull(),
    fr: integer("fr").notNull(),
    status: text("status", { enum: ["OK", "NOT_VIABLE"] }).notNull(),
    lowCopCarga: integer("low_cop_carga"),
    stepCopCarga: integer("step_cop_carga").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ name: "user_band_company_date_type_fr_pk", columns: [t.companyId, t.valueDate, t.coffeeType, t.fr] })],
);
