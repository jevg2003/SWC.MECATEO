import { z } from "zod";
import { daysBetweenKeys } from "@/core/time/bogota";
import { decimalString, marketIndicatorIdSchema } from "./shared/market";

/** One leap year of span: more cannot be overlaid on the same calendar. */
export const MAX_YEAR_VIEW_DAYS = 366;
const MAX_RANGE_DAYS = 366 * 25;

export const historyInput = z
  .strictObject({
    indicator: marketIndicatorIdSchema,
    from: z.iso.date({ error: "Indique la fecha inicial" }),
    to: z.iso.date({ error: "Indique la fecha final" }),
    view: z.enum(["range", "year"]).default("range"),
  })
  .superRefine(({ from, to, view }, ctx) => {
    const days = daysBetweenKeys(from, to);
    const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["to"], message });
    if (days < 0) fail("La fecha final es anterior a la inicial");
    else if (view === "year" && days >= MAX_YEAR_VIEW_DAYS) fail("La comparación por año admite un periodo de máximo un año");
    else if (days > MAX_RANGE_DAYS) fail("El rango es demasiado largo");
  });
export type HistoryInput = z.infer<typeof historyInput>;

export const historyPointSchema = z.strictObject({
  date: z.iso.date(),
  /** Null is a gap: "sin dato", never interpolated and never 0. */
  value: decimalString.nullable(),
  /** Value completed by the system, not published by the source: left out of the monthly average. */
  filled: z.boolean(),
});
export type HistoryPoint = z.infer<typeof historyPointSchema>;

export const historySeriesSchema = z.strictObject({
  /** Calendar year in which the window of this series starts. */
  year: z.number().int(),
  points: z.array(historyPointSchema),
});
export type HistorySeries = z.infer<typeof historySeriesSchema>;

/** A coffee headline on the day (Bogota) it was published: context for the chart. */
export const historyNewsSchema = z.strictObject({ date: z.iso.date(), title: z.string(), outlet: z.string(), url: z.string() });
export type HistoryNews = z.infer<typeof historyNewsSchema>;

export const historyOutput = z.strictObject({
  indicator: marketIndicatorIdSchema,
  unit: z.string(),
  /** One series in the range view; one per year with data in the year view, newest first. */
  series: z.array(historySeriesSchema),
  /** Newest first; empty in the year view. */
  news: z.array(historyNewsSchema),
});
export type History = z.infer<typeof historyOutput>;
