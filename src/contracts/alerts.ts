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

export const alertViewSchema = z.strictObject({
  id: z.uuid(),
  valueDate: z.iso.date(),
  horizonDays: z.number().int().positive(),
  use: alertUseSchema,
  // v1 only writes NO_SIGNAL: widening this is a deliberate Hito 2 change.
  outcome: z.literal("NO_SIGNAL"),
  noSignalReason: noSignalReasonSchema,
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
