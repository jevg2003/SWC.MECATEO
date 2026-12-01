import { boolean, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { CompanyId } from "../../contracts/shared/company";

// Plan v3 (c.1). Relative imports only: drizzle-kit loads this file through src/server/db/schema.ts.

export const company = pgTable("company", {
  id: uuid("id").primaryKey().defaultRandom().$type<CompanyId>(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nit: text("nit"),
  /** Onboarding profile, validated by the server when T-R5 writes it. */
  profile: jsonb("profile").notNull().default({}),
  brand: jsonb("brand").notNull().default({}),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

/** The column every company-owned table carries. */
export const companyIdColumn = () =>
  uuid("company_id")
    .$type<CompanyId>()
    .references(() => company.id);
