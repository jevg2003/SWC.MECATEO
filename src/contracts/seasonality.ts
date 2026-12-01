import { z } from "zod";
import { marketIndicatorIdSchema } from "./shared/market";

export const harvestSeasonSchema = z.strictObject({
  calendar: z.enum(["CO_A", "CO_B", "BR"]),
  season: z.enum(["principal", "mitaca", "helada"]),
  monthStart: z.number().int().min(1).max(12),
  monthEnd: z.number().int().min(1).max(12),
  regions: z.string(),
  source: z.string(),
  sourceUrl: z.url(),
  toValidate: z.boolean(),
});
export type HarvestSeason = z.infer<typeof harvestSeasonSchema>;

export const monthSeasonSchema = z.strictObject({
  month: z.number().int().min(1).max(12),
  years: z.number().int().nonnegative(),
  days: z.number().int().nonnegative(),
  /** Null: "muestra insuficiente". */
  average: z.number().nullable(),
  changeYears: z.number().int().nonnegative(),
  changePct: z.number().nullable(),
});

export const seasonalityInput = z.strictObject({ indicator: marketIndicatorIdSchema.default("FNC_FR94") });
export const seasonalityOutput = z.strictObject({
  indicator: marketIndicatorIdSchema,
  unit: z.string(),
  minYears: z.number().int().positive(),
  /** All twelve months, over everything stored for the indicator. */
  months: z.array(monthSeasonSchema).length(12),
  seasons: z.array(harvestSeasonSchema),
});
export type Seasonality = z.infer<typeof seasonalityOutput>;
