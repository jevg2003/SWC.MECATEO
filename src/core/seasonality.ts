/** Under this many years a calendar month says nothing: "muestra insuficiente" (R-10). */
export const MIN_SEASON_YEARS = 3;

export interface MonthSeason {
  month: number;
  /** Years with at least one value in this month, and the days they add up to. */
  years: number;
  days: number;
  /** Mean of the yearly monthly means; null under MIN_SEASON_YEARS. */
  average: number | null;
  /** Mean change against the previous month, in %, over the years that have both; null under MIN_SEASON_YEARS. */
  changeYears: number;
  changePct: number | null;
}

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const round = (value: number) => Math.round(value * 100) / 100;
const enough = (values: readonly number[]) => (values.length >= MIN_SEASON_YEARS ? round(mean(values)) : null);

/**
 * `points` are published daily values only: gaps and filled rows are left out by the caller.
 * shortcut: a month with one captured day counts as a year; `days` is shown so it can be judged.
 */
export function monthlySeasonality(points: readonly { date: string; value: string }[]): MonthSeason[] {
  const byMonth = new Map<number, number[]>();
  for (const { date, value } of points) {
    const index = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
    byMonth.set(index, [...(byMonth.get(index) ?? []), Number(value)]);
  }
  return Array.from({ length: 12 }, (_, i) => {
    const own = [...byMonth].filter(([index]) => index % 12 === i);
    const changes = own.flatMap(([index, values]) => {
      const previous = byMonth.get(index - 1);
      return previous ? [(mean(values) / mean(previous) - 1) * 100] : [];
    });
    return {
      month: i + 1,
      years: own.length,
      days: own.reduce((sum, [, values]) => sum + values.length, 0),
      average: enough(own.map(([, values]) => mean(values))),
      changeYears: changes.length,
      changePct: enough(changes),
    };
  });
}
