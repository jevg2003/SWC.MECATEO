import { boolean, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

// Plan v3 T-P4 (11 DEC-10). Relative imports only: drizzle-kit loads this file through src/server/db/schema.ts.

/** Versioned: a correction inserts a whole new version; readers use the highest one. */
export const harvestSeason = pgTable(
  "harvest_season",
  {
    version: integer("version").notNull(),
    calendar: text("calendar", { enum: ["CO_A", "CO_B", "BR"] }).notNull(),
    season: text("season", { enum: ["principal", "mitaca", "helada"] }).notNull(),
    monthStart: integer("month_start").notNull(),
    monthEnd: integer("month_end").notNull(),
    regions: text("regions").notNull(),
    source: text("source").notNull(),
    sourceUrl: text("source_url").notNull(),
    toValidate: boolean("to_validate").notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.version, t.calendar, t.season] })],
);
