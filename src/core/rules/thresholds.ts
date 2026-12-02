import { z } from "zod";

/** Every threshold the signal rules read, with its default. */
export const DEFAULT_THRESHOLDS = {
  /** Daily TRM move (percent) from which a day is flagged as atypical. */
  trmDailyMovePct: 1,
  /** Daily TRM move (percent) from which the signal becomes an alert. */
  trmDailyAlertPct: 2,
} as const;

export type Thresholds = { [K in keyof typeof DEFAULT_THRESHOLDS]: number };
export type RuleThresholds = Thresholds;

const positive = z.number().positive().finite();

export const thresholdsSchema = z.object({
  trmDailyMovePct: positive,
  trmDailyAlertPct: positive,
}) satisfies z.ZodType<Thresholds>;
