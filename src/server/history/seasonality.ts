import { and, asc, desc, eq, lte } from "drizzle-orm";
import type { Seasonality } from "@/contracts/seasonality";
import type { MarketIndicatorId } from "@/contracts/shared/market";
import { MIN_SEASON_YEARS, monthlySeasonality } from "@/core/seasonality";
import { bogotaDateKey } from "@/core/time/bogota";
import type { Db } from "../db/client";
import { quote, trmRate } from "../db/schema";
import { harvestSeason } from "./schema";

const UNITS: Record<MarketIndicatorId, string> = { TRM: "COP/USD", FNC_FR94: "COP/carga", KC_CLOSE: "USc/lb" };

/** Published values only, one per day. TRM counts its start day: a weekend range is one publication. */
async function published(db: Db, indicator: MarketIndicatorId, today: string): Promise<{ date: string; value: string }[]> {
  if (indicator === "TRM") {
    return db.select({ date: trmRate.validFrom, value: trmRate.value }).from(trmRate).where(lte(trmRate.validFrom, today)).orderBy(asc(trmRate.validFrom));
  }
  const rows = await db
    .selectDistinctOn([quote.valueDate], { date: quote.valueDate, value: quote.value, filled: quote.filled })
    .from(quote)
    .where(and(eq(quote.indicator, indicator), lte(quote.valueDate, today)))
    .orderBy(asc(quote.valueDate), desc(quote.version));
  return rows.filter((row) => !row.filled);
}

async function currentSeasons(db: Db) {
  const rows = await db.select().from(harvestSeason).orderBy(desc(harvestSeason.version), asc(harvestSeason.calendar), asc(harvestSeason.monthStart));
  return rows.filter((row) => row.version === rows[0]?.version).map(({ version: _version, ...season }) => season);
}

/** Read model of the seasonality panel of /historial and of the `get_seasonality` tool (R-10). */
export async function getSeasonality(db: Db, indicator: MarketIndicatorId, now: Date): Promise<Seasonality> {
  const months = monthlySeasonality(await published(db, indicator, bogotaDateKey(now)));
  return { indicator, unit: UNITS[indicator], minYears: MIN_SEASON_YEARS, months, seasons: await currentSeasons(db) };
}
