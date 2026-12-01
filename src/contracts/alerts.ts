import { z } from "zod";

/** Closed enum of "no signal" reasons (DEC-01, plan §10). */
export const NO_SIGNAL_REASONS = ["NO_BACKTEST_APPROVED", "DOES_NOT_BEAT_BASELINE", "INSUFFICIENT_DATA", "STALE_DATA", "NEUTRAL_ZONE"] as const;
export const noSignalReasonSchema = z.enum(NO_SIGNAL_REASONS);
export type NoSignalReason = z.infer<typeof noSignalReasonSchema>;

export const ALERT_OUTCOMES = ["KEEP", "SELL", "DOWNSIDE_RISK", "NO_SIGNAL"] as const;
export const ALERT_USES = ["STORAGE", "PURCHASE_PRICE", "HEDGE"] as const;
export const alertUseSchema = z.enum(ALERT_USES);

/** 30 days is the default horizon; 90 stays defined but inactive (DEC-01). */
export const ALERT_HORIZONS = [30, 60] as const;

const count = z.number().int().nonnegative();
const casesSchema = z.object({ n: count, m: count, from: z.iso.date(), to: z.iso.date() });

/** What an alert was based on, stored with it (`alert.evidence`). */
export const alertEvidenceSchema = z.object({
  ruleVersion: z.string(),
  /** Day of the FNC price evaluated; null without any. */
  asOf: z.iso.date().nullable(),
  /** Days with an FNC price known when the alert was written. */
  historyDays: count,
  similar: casesSchema.nullable(),
  base: casesSchema.nullable(),
  /** Share of the price. 0 while no holding cost is configured. */
  holdingCost: z.number().nonnegative(),
  backtest: z.object({
    events: count,
    minEvents: count,
    brierSkill: z.number(),
    ciLow: z.number(),
    maxCalibrationGap: z.number(),
    economicCopCarga: z.number(),
    from: z.iso.date().nullable(),
    to: z.iso.date().nullable(),
    passed: z.boolean(),
  }),
});
export type AlertEvidence = z.infer<typeof alertEvidenceSchema>;

export const alertViewSchema = z.strictObject({
  id: z.uuid(),
  valueDate: z.iso.date(),
  horizonDays: z.number().int().positive(),
  use: alertUseSchema,
  outcome: z.enum(ALERT_OUTCOMES),
  /** Only on NO_SIGNAL. */
  noSignalReason: noSignalReasonSchema.nullable(),
  /** "en N de cada M casos parecidos...", with M and the period. Null without enough cases. */
  statement: z.string().nullable(),
  /** Backtest result in COP/carga, or "histórico insuficiente: N días". Null on rows from before the engine. */
  backtestText: z.string().nullable(),
  costNote: z.string().nullable(),
  validUntil: z.iso.date(),
  seen: z.boolean(),
});
export type AlertView = z.infer<typeof alertViewSchema>;

export const alertsInput = z.strictObject({});
export const alertsOutput = z.strictObject({
  current: z.array(alertViewSchema),
  history: z.array(alertViewSchema),
  /** Current alerts this user has not marked as seen. */
  newCount: z.number().int().nonnegative(),
});
export type Alerts = z.infer<typeof alertsOutput>;

export const markSeenInput = z.strictObject({ alertId: z.uuid({ error: "Alerta no válida" }) });
export const markSeenOutput = z.strictObject({ seen: z.literal(true) });
