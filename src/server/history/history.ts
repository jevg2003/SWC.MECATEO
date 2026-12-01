import { and, asc, between, desc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import type { History, HistoryInput, HistoryNews, HistoryPoint, HistorySeries } from "@/contracts/history";
import type { MarketIndicatorId } from "@/contracts/shared/market";
import { addDaysToKey, bogotaDateKey, bogotaStartOfDay } from "@/core/time/bogota";
import { isBusinessDay, lastClosedBusinessDay, type HolidaySet } from "@/core/time/business-calendar";
import { readFlags } from "@/infrastructure/flags";
import type { Db } from "../db/client";
import { holiday, newsItem, quote, trmRate } from "../db/schema";

const UNITS: Record<MarketIndicatorId, string> = { TRM: "COP/USD", FNC_FR94: "COP/carga", KC_CLOSE: "USc/lb" };

type Values = Map<string, { value: string; filled: boolean }>;

/** Value per day inside [from, to]: latest quote version, or every day a TRM validity range covers. */
async function readValues(db: Db, indicator: MarketIndicatorId, from: string, to: string): Promise<Values> {
  const values: Values = new Map();
  if (indicator === "TRM") {
    const ranges = await db
      .select()
      .from(trmRate)
      .where(and(lte(trmRate.validFrom, to), sql`coalesce(${trmRate.validTo}, ${trmRate.validFrom}) >= ${from}`))
      .orderBy(asc(trmRate.validFrom));
    for (const range of ranges) {
      for (let day = range.validFrom; day <= (range.validTo ?? range.validFrom); day = addDaysToKey(day, 1)) {
        values.set(day, { value: range.value, filled: false });
      }
    }
    return values;
  }
  const rows = await db
    .selectDistinctOn([quote.valueDate])
    .from(quote)
    .where(and(eq(quote.indicator, indicator), between(quote.valueDate, from, to)))
    .orderBy(asc(quote.valueDate), desc(quote.version));
  for (const row of rows) values.set(row.valueDate, { value: row.value, filled: row.filled });
  return values;
}

async function firstDataDay(db: Db, indicator: MarketIndicatorId): Promise<string | null> {
  const [row] =
    indicator === "TRM"
      ? await db.select({ day: trmRate.validFrom }).from(trmRate).orderBy(asc(trmRate.validFrom)).limit(1)
      : await db.select({ day: quote.valueDate }).from(quote).where(eq(quote.indicator, indicator)).orderBy(asc(quote.valueDate)).limit(1);
  return row?.day ?? null;
}

/**
 * Business days of the window, each with its value or null (a gap), plus any non-business day that
 * does have a value. TRM days after a published range and quotes not yet due are not gaps.
 */
async function readWindow(db: Db, indicator: MarketIndicatorId, from: string, to: string, due: string, holidays: HolidaySet): Promise<HistoryPoint[]> {
  const values = await readValues(db, indicator, from, to);
  const points: HistoryPoint[] = [];
  for (let day = from; day <= to; day = addDaysToKey(day, 1)) {
    const found = values.get(day);
    // Weekends and holidays are not shown for TRM either, so every indicator shares one calendar.
    const business = isBusinessDay(day, holidays);
    if (found && (business || indicator !== "TRM")) points.push({ date: day, ...found });
    else if (!found && business && day <= due) points.push({ date: day, value: null, filled: false });
  }
  return points;
}

/** The same month and day `years` earlier (29 February rolls to 1 March). */
function yearsBefore(day: string, years: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year - years, month - 1, date)).toISOString().slice(0, 10);
}

/** shortcut: only the newest headlines of a long range get a marker; page or group in SQL when that is missed. */
const MAX_NEWS = 300;

async function readNewsMarks(db: Db, from: string, to: string): Promise<HistoryNews[]> {
  const flags = readFlags();
  const via = [...(flags.newsRss ? ["rss" as const] : []), ...(flags.googleNews ? ["google-news" as const] : [])];
  const rows = await db
    .select({ publishedAt: newsItem.publishedAt, title: newsItem.title, outlet: newsItem.outlet, url: newsItem.url })
    .from(newsItem)
    .where(and(newsItem.coffee, inArray(newsItem.via, via), gte(newsItem.publishedAt, bogotaStartOfDay(from)), lt(newsItem.publishedAt, bogotaStartOfDay(addDaysToKey(to, 1)))))
    .orderBy(desc(newsItem.publishedAt), newsItem.url)
    .limit(MAX_NEWS);
  return rows.map(({ publishedAt, ...row }) => ({ date: bogotaDateKey(publishedAt), ...row }));
}

/** Read model of /historial (F5-1a, RF-02). */
export async function getHistory(db: Db, input: HistoryInput, now: Date): Promise<History> {
  const { indicator, from, to, view } = input;
  const holidays: HolidaySet = new Set((await db.select({ date: holiday.date }).from(holiday)).map((row) => row.date));
  const due = lastClosedBusinessDay(now, holidays);
  const first = view === "year" ? await firstDataDay(db, indicator) : null;

  const series: HistorySeries[] = [];
  for (let back = 0; ; back++) {
    const start = yearsBefore(from, back);
    const end = yearsBefore(to, back);
    if (back > 0 && (first === null || end < first)) break;
    const points = await readWindow(db, indicator, start, end, due, holidays);
    if (back === 0 || points.some((point) => point.value !== null)) series.push({ year: Number(start.slice(0, 4)), points });
  }
  // Overlaid years share one axis, so a headline could not be told apart by year: no marks there.
  const news = view === "range" ? await readNewsMarks(db, from, to) : [];
  return { indicator, unit: UNITS[indicator], series, news };
}
