import { date, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { companyIdColumn } from "../db/company-schema";
import { ALERT_OUTCOMES, ALERT_USES, NO_SIGNAL_REASONS } from "../../contracts/alerts";

// Plan §10. Relative imports only: drizzle-kit loads this file through src/server/db/schema.ts.

export const alert = pgTable(
  "alert",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: companyIdColumn().notNull(),
    valueDate: date("value_date").notNull(),
    horizonDays: integer("horizon_days").notNull(),
    use: text("use", { enum: ALERT_USES }).notNull(),
    outcome: text("outcome", { enum: ALERT_OUTCOMES }).notNull(),
    probability: numeric("probability"),
    noSignalReason: text("no_signal_reason", { enum: NO_SIGNAL_REASONS }),
    baseRate: numeric("base_rate"),
    // Foreign keys arrive with signal_rule and backtest_run (Hito 2).
    ruleId: uuid("rule_id"),
    backtestRunId: uuid("backtest_run_id"),
    validUntil: date("valid_until").notNull(),
    observedResult: text("observed_result"),
    /** What the alert is based on (alertEvidenceSchema); null on rows from before the engine. */
    evidence: jsonb("evidence"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("alert_company_value_date_horizon_use_key").on(t.companyId, t.valueDate, t.horizonDays, t.use)],
);

export const alertSeen = pgTable(
  "alert_seen",
  {
    companyId: companyIdColumn().notNull(),
    userEmail: text("user_email").notNull(),
    alertId: uuid("alert_id")
      .notNull()
      .references(() => alert.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userEmail, t.alertId] })],
);
