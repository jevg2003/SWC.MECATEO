import { z } from "zod";

/** Money and rates travel as decimal text: never z.number() for money (plan §6.2, rule 3). */
export const decimalString = z.string().trim().regex(/^\d+(\.\d+)?$/, { error: "Ingrese un número mayor que cero" });
/** A typed price: zero is never a real quote. */
const priceString = z.string().trim().regex(/^(?=.*[1-9])\d+(\.\d+)?$/, { error: "Ingrese un número mayor que cero" });
export const copPerCarga = priceString.brand<"CopPerCarga">();
export const uscPerLb = priceString.brand<"UscPerLb">();
export const copPerKg = priceString.brand<"CopPerKg">();

export const marketIndicatorIdSchema = z.enum(["TRM", "FNC_FR94", "KC_CLOSE"]);
export type MarketIndicatorId = z.infer<typeof marketIndicatorIdSchema>;

export const marketIndicatorSchema = z.strictObject({
  id: marketIndicatorIdSchema,
  label: z.string(),
  unit: z.string(),
  /** Null means "Sin dato": never shown as 0. */
  value: decimalString.nullable(),
  valueDate: z.iso.date().nullable(),
  /** TRM only: last day of the validity range. */
  validTo: z.iso.date().nullable(),
  source: z.string(),
  sourceUrl: z.url(),
  /** Email of who loaded it; null for automatic captures. */
  enteredBy: z.string().nullable(),
  stale: z.boolean(),
});
export type MarketIndicator = z.infer<typeof marketIndicatorSchema>;

export const seriesPointSchema = z.strictObject({ date: z.iso.date(), value: decimalString });
export type SeriesPoint = z.infer<typeof seriesPointSchema>;

export const marketSnapshotInput = z.strictObject({});

/** Same whitelist for ADMIN and USER: nothing here is sensitive. */
export const marketSnapshotOutput = z.strictObject({
  asOf: z.iso.datetime(),
  canLoadDailyPrice: z.boolean(),
  /** The server captures the FNC prices by itself: the form is then only a correction. */
  autoCapture: z.boolean(),
  indicators: z.array(marketIndicatorSchema),
  series: z.strictObject({
    TRM: z.array(seriesPointSchema),
    FNC_FR94: z.array(seriesPointSchema),
    KC_CLOSE: z.array(seriesPointSchema),
  }),
});
export type MarketSnapshot = z.infer<typeof marketSnapshotOutput>;

/** Manual daily FNC form (DEC-06): FR 94, KC close, pasilla and value date. */
export const dailyQuotesInput = z.strictObject({
  valueDate: z.iso.date({ error: "Indique la fecha valor" }),
  fncFr94: copPerCarga,
  kcClose: uscPerLb,
  pasilla: copPerKg,
  /** Second submit after the user saw the warnings. */
  confirm: z.boolean().default(false),
});
export type DailyQuotesInput = z.infer<typeof dailyQuotesInput>;
export type DailyQuotesFormValues = z.input<typeof dailyQuotesInput>;

export const quoteWarningSchema = z.strictObject({
  kind: z.enum(["VARIATION", "NON_BUSINESS_DAY"]),
  message: z.string(),
});
export type QuoteWarning = z.infer<typeof quoteWarningSchema>;

export const dailyQuotesOutput = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("NEEDS_CONFIRMATION"), warnings: z.array(quoteWarningSchema).min(1) }),
  z.strictObject({
    status: z.literal("SAVED"),
    valueDate: z.iso.date(),
    versions: z.array(z.strictObject({ indicator: z.enum(["FNC_FR94", "KC_CLOSE", "FNC_PASILLA"]), version: z.number().int().positive(), created: z.boolean() })),
  }),
]);
export type DailyQuotesResult = z.infer<typeof dailyQuotesOutput>;
