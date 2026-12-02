import { Decimal } from "decimal.js";
import type { HistoryPoint } from "@/contracts/history";

export interface MonthlyAverage {
  /** `YYYY-MM`. */
  month: string;
  /** Null when the month has no published value: "sin dato", never 0. */
  average: number | null;
  count: number;
}

/** Mean of the published values of each month: gaps and rows with `filled = true` are left out. */
export function monthlyAverages(points: readonly HistoryPoint[]): MonthlyAverage[] {
  const months = new Map<string, string[]>();
  for (const { date, value, filled } of points) {
    const month = date.slice(0, 7);
    const values = months.get(month) ?? [];
    months.set(month, values);
    if (value !== null && !filled) values.push(value);
  }
  return [...months].map(([month, values]) => ({
    month,
    average: values.length ? Decimal.sum(...values).div(values.length).toNumber() : null,
    count: values.length,
  }));
}

/** Runs of consecutive points without value. */
export function gapRanges(points: readonly HistoryPoint[]): { from: string; to: string; days: number }[] {
  const gaps: { from: string; to: string; days: number }[] = [];
  let open = false;
  for (const { date, value } of points) {
    const last = gaps.at(-1);
    if (value !== null) open = false;
    else if (open && last) {
      last.to = date;
      last.days++;
    } else {
      gaps.push({ from: date, to: date, days: 1 });
      open = true;
    }
  }
  return gaps;
}

/**
 * Horizontal position of a day for the overlay: its month and day moved onto a leap reference year,
 * keeping the year jump of a window that crosses December.
 */
export function dayOffset(date: string, windowYear: number): number {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return (Date.UTC(2000 + year - windowYear, month - 1, day) - Date.UTC(2000, 0, 1)) / 86_400_000;
}
