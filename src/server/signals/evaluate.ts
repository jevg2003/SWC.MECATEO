import { ALERT_HORIZONS, type NoSignalReason } from "@/contracts/alerts";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import { isBusinessDay, type HolidaySet } from "@/core/time/business-calendar";
import { isDailyQuoteStale } from "@/core/time/staleness";
import type { Db } from "../db/client";
import { forEachCompany } from "../db/company-repository";
import { quoteSeries } from "../db/quote-repository";
import { holiday } from "../db/schema";
import { alert } from "./schema";

/** An alert stands until the next business day, when the job evaluates again. */
function nextBusinessDay(dateKey: string, holidays: HolidaySet): string {
  let day = addDaysToKey(dateKey, 1);
  while (!isBusinessDay(day, holidays)) day = addDaysToKey(day, 1);
  return day;
}

/**
 * Job `signals.evaluate`, v1 (F6-1a): no rule can be ACTIVE yet, so every horizon gets NO_SIGNAL,
 * once per active company. The unique key (company_id, value_date, horizon_days, use) makes a second run on the same day a no-op.
 * Returns the number of rows written.
 */
export async function evaluateSignals(db: Db, now: Date): Promise<number> {
  const valueDate = bogotaDateKey(now);
  const [holidayRows, [fnc]] = await Promise.all([db.select({ date: holiday.date }).from(holiday), quoteSeries(db, "FNC_FR94", 1)]);
  const holidays = new Set(holidayRows.map((row) => row.date));
  const noSignalReason: NoSignalReason = isDailyQuoteStale(fnc?.valueDate ?? null, now, holidays) ? "STALE_DATA" : "NO_BACKTEST_APPROVED";
  const validUntil = nextBusinessDay(valueDate, holidays);
  // One probability serves the three uses (DEC-01); v1 records it under the storage use only.
  const rows = ALERT_HORIZONS.map((horizonDays) => ({ valueDate, horizonDays, use: "STORAGE" as const, outcome: "NO_SIGNAL" as const, noSignalReason, validUntil }));
  let written = 0;
  await forEachCompany(db, async (companyId) => {
    const inserted = await db
      .insert(alert)
      .values(rows.map((row) => ({ ...row, companyId })))
      .onConflictDoNothing()
      .returning({ id: alert.id });
    written += inserted.length;
  });
  return written;
}
