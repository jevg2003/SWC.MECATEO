import { and, asc, eq } from "drizzle-orm";
import { ALERT_HORIZONS, type AlertEvidence, type ALERT_OUTCOMES, type NoSignalReason } from "@/contracts/alerts";
import { addDaysToKey, bogotaDateKey } from "@/core/time/bogota";
import { isBusinessDay, type HolidaySet } from "@/core/time/business-calendar";
import { isDailyQuoteStale } from "@/core/time/staleness";
import type { Db } from "../db/client";
import { forEachCompany } from "../db/company-repository";
import { holiday, quote } from "../db/schema";
import { ACCEPTANCE, forecastAt, judge, MIN_SIMILAR, NEUTRAL_ZONE, RULE_VERSION, walkForward, type PriceRow } from "./backtest";
import { alert } from "./schema";

/**
 * shortcut: no holding cost can be configured yet (DEC-01 leaves rate and storage empty), so it is 0 and every
 * alert says so. Read it from the company settings when an Administrator can write it.
 */
const HOLDING_COST = 0;

/** An alert stands until the next business day, when the job evaluates again. */
function nextBusinessDay(dateKey: string, holidays: HolidaySet): string {
  let day = addDaysToKey(dateKey, 1);
  while (!isBusinessDay(day, holidays)) day = addDaysToKey(day, 1);
  return day;
}

interface Evaluation {
  outcome: (typeof ALERT_OUTCOMES)[number];
  noSignalReason: NoSignalReason | null;
  probability: string | null;
  baseRate: string | null;
  evidence: AlertEvidence;
}

/** One horizon: the walk-forward decides whether the rule may speak, then today's similar cases decide what it says. */
function evaluateHorizon(rows: readonly PriceRow[], horizon: number, now: Date, stale: boolean): Evaluation {
  const days = [...new Set(rows.map((row) => row.date))].sort();
  const asOf = days.at(-1) ?? null;
  const today = asOf === null ? null : forecastAt(rows, asOf, now, horizon, HOLDING_COST);
  const enough = today !== null && today.similar.m >= MIN_SIMILAR;
  const { checks, ...backtest } = judge(walkForward(rows, horizon, now, HOLDING_COST));

  let noSignalReason: NoSignalReason | null = null;
  if (stale) noSignalReason = "STALE_DATA";
  else if (!enough || !checks.events) noSignalReason = "INSUFFICIENT_DATA";
  else if (!checks.skill) noSignalReason = "DOES_NOT_BEAT_BASELINE";
  else if (!backtest.passed) noSignalReason = "NO_BACKTEST_APPROVED";
  else if (today.p >= NEUTRAL_ZONE[0] && today.p <= NEUTRAL_ZONE[1]) noSignalReason = "NEUTRAL_ZONE";

  return {
    outcome: noSignalReason ? "NO_SIGNAL" : today!.p > NEUTRAL_ZONE[1] ? "KEEP" : "SELL",
    noSignalReason,
    probability: noSignalReason || !today ? null : today.p.toFixed(4),
    baseRate: enough ? today.baseP.toFixed(4) : null,
    evidence: {
      ruleVersion: RULE_VERSION,
      asOf,
      historyDays: days.length,
      similar: enough ? today.similar : null,
      base: enough ? today.base : null,
      holdingCost: HOLDING_COST,
      backtest: { ...backtest, minEvents: ACCEPTANCE.minEvents },
    },
  };
}

/**
 * Job `signals.evaluate`: one evaluation per horizon over the FNC price, copied to every active company.
 * The unique key (company_id, value_date, horizon_days, use) makes a second run on the same day a no-op.
 * Returns the number of rows written.
 */
export async function evaluateSignals(db: Db, now: Date): Promise<number> {
  const valueDate = bogotaDateKey(now);
  const [holidayRows, quotes] = await Promise.all([
    db.select({ date: holiday.date }).from(holiday),
    // Every version with its fetched_at: the backtest picks the one known on each day.
    db
      .select({ date: quote.valueDate, value: quote.value, knownAt: quote.fetchedAt })
      .from(quote)
      .where(and(eq(quote.indicator, "FNC_FR94"), eq(quote.filled, false)))
      .orderBy(asc(quote.valueDate), asc(quote.version)),
  ]);
  const holidays = new Set(holidayRows.map((row) => row.date));
  const rows = quotes.map((row) => ({ ...row, value: Number(row.value) })).filter((row) => row.knownAt <= now && row.date <= valueDate);
  const stale = isDailyQuoteStale(rows.at(-1)?.date ?? null, now, holidays);
  const validUntil = nextBusinessDay(valueDate, holidays);
  // One probability serves the three uses (DEC-01); it is recorded under the storage use only.
  const evaluations = ALERT_HORIZONS.map((horizonDays) => ({ valueDate, horizonDays, use: "STORAGE" as const, validUntil, ...evaluateHorizon(rows, horizonDays, now, stale) }));
  let written = 0;
  await forEachCompany(db, async (companyId) => {
    const inserted = await db
      .insert(alert)
      .values(evaluations.map((row) => ({ ...row, companyId })))
      .onConflictDoNothing()
      .returning({ id: alert.id });
    written += inserted.length;
  });
  return written;
}
