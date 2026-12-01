import type { HarvestSeason, Seasonality } from "@/contracts/seasonality";
import { dayOffset } from "./series";

export const CALENDARS: Record<HarvestSeason["calendar"], string> = { CO_A: "Colombia grupo A", CO_B: "Colombia grupo B", BR: "Brasil" };
export const SEASONS: Record<HarvestSeason["season"], string> = { principal: "Cosecha principal", mitaca: "Mitaca", helada: "Riesgo de helada" };
export const SEASON_COLORS: Record<HarvestSeason["season"], string> = { principal: "var(--chart-2)", mitaca: "var(--chart-3)", helada: "var(--chart-4)" };

export const monthName = (month: number) => new Intl.DateTimeFormat("es-CO", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, month - 1, 1)));

export interface Band {
  season: HarvestSeason["season"];
  x1: number;
  x2: number;
}

/** The stretches of [from, to] each season covers, in the horizontal units of the chart (`dayOffset`). */
export function seasonBands(seasons: Seasonality["seasons"], from: string, to: string, windowYear: number): Band[] {
  const bands: Band[] = [];
  for (let year = Number(from.slice(0, 4)) - 1; year <= Number(to.slice(0, 4)); year++) {
    for (const { season, monthStart, monthEnd } of seasons) {
      // A season may cross December; day 0 of the next month is the last day of this one.
      const endYear = monthEnd < monthStart ? year + 1 : year;
      const start = new Date(Date.UTC(year, monthStart - 1, 1)).toISOString().slice(0, 10);
      const end = new Date(Date.UTC(endYear, monthEnd, 0)).toISOString().slice(0, 10);
      if (end < from || start > to) continue;
      bands.push({ season, x1: dayOffset(start < from ? from : start, windowYear), x2: dayOffset(end > to ? to : end, windowYear) });
    }
  }
  return bands;
}
