import { bogotaDateKey } from "./bogota";
import { lastClosedBusinessDay, type HolidaySet } from "./business-calendar";

/** FNC and KC: stale when there is no value for the last business day closed at 18:00 Bogota (DEC-14). */
export function isDailyQuoteStale(latestValueDate: string | null, now: Date, holidays: HolidaySet): boolean {
  return latestValueDate === null || latestValueDate < lastClosedBusinessDay(now, holidays);
}

export interface TrmValidity {
  validFrom: string;
  /** Null when the source did not publish an end; the range is then its first day only. */
  validTo: string | null;
}

/** TRM: stale when no validity range covers today in Bogota (DEC-14, DEC-26). */
export function isTrmStale(latest: TrmValidity | null, now: Date): boolean {
  if (!latest) return true;
  const today = bogotaDateKey(now);
  return !(latest.validFrom <= today && today <= (latest.validTo ?? latest.validFrom));
}
