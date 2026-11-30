import { addDaysToKey, bogotaDateKey } from "./bogota";

/** Colombian holidays as `YYYY-MM-DD` keys (table `holiday`, editable by the Administrator). */
export type HolidaySet = ReadonlySet<string>;

/** Hour (Bogota) after which a business day counts as closed for daily quotes (DEC-14). */
export const DAILY_CLOSE_HOUR = 18;

const HOUR_MS = 3_600_000;

/** Monday to Friday and not a holiday (DEC-15). */
export function isBusinessDay(dateKey: string, holidays: HolidaySet): boolean {
  const weekday = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(dateKey);
}

/** The closest business day strictly before `dateKey`. */
export function previousBusinessDay(dateKey: string, holidays: HolidaySet): string {
  let day = addDaysToKey(dateKey, -1);
  while (!isBusinessDay(day, holidays)) day = addDaysToKey(day, -1);
  return day;
}

/** The latest business day whose 18:00 (Bogota) has already passed at `now`. */
export function lastClosedBusinessDay(now: Date, holidays: HolidaySet): string {
  const today = bogotaDateKey(now);
  const bogotaHour = new Date(now.getTime() - 5 * HOUR_MS).getUTCHours();
  return isBusinessDay(today, holidays) && bogotaHour >= DAILY_CLOSE_HOUR ? today : previousBusinessDay(today, holidays);
}
