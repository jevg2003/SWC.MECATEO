import { desc, eq, max } from "drizzle-orm";
import type { Health } from "@/contracts/health";
import type { CompanyId } from "@/contracts/shared/company";
import { bogotaDateKey } from "@/core/time/bogota";
import { readFlags } from "@/infrastructure/flags";
import type { Db } from "../db/client";
import { forEachCompany } from "../db/company-repository";
import { quoteSeries } from "../db/quote-repository";
import { dataHealth, holiday, newsFeedStatus } from "../db/schema";
import { trmForDate, trmSeries } from "../db/trm-repository";
import { userBand } from "../pricing/schema";
import { evaluateHealth, type HealthCheck } from "./evaluate";

const ORDER = ["fnc", "trm", "news", "band"];

/** Reads what is stored with the same readers the market screen uses, and compares it with what is expected now. */
export async function computeHealth(db: Db, companyId: CompanyId, now: Date): Promise<HealthCheck[]> {
  const [holidays, fnc, kc, trmToday, trmLatest, news, band] = await Promise.all([
    db.select({ date: holiday.date }).from(holiday),
    quoteSeries(db, "FNC_FR94", 1),
    quoteSeries(db, "KC_CLOSE", 1),
    trmForDate(db, bogotaDateKey(now)),
    trmSeries(db, 1),
    db.select({ at: max(newsFeedStatus.lastOkAt) }).from(newsFeedStatus),
    db.select({ day: userBand.valueDate }).from(userBand).where(eq(userBand.companyId, companyId)).orderBy(desc(userBand.valueDate)).limit(1),
  ]);
  return evaluateHealth(
    {
      fncDate: fnc[0]?.valueDate ?? null,
      kcDate: kc[0]?.valueDate ?? null,
      trm: trmToday ?? trmLatest[0] ?? null,
      newsLastOkAt: news[0]?.at ?? null,
      bandDate: band[0]?.day ?? null,
      autoCapture: readFlags().fncPdf,
    },
    now,
    new Set(holidays.map((h) => h.date)),
  );
}

async function saveHealth(db: Db, companyId: CompanyId, checks: HealthCheck[], now: Date): Promise<void> {
  for (const { source, state, message, expectedOn, lastOkOn } of checks) {
    const values = { companyId, source, state, detail: message, expectedOn, lastOkOn, checkedAt: now };
    await db.insert(dataHealth).values(values).onConflictDoUpdate({ target: [dataHealth.companyId, dataHealth.source], set: values });
  }
}

/** data.health worker: one row per company and source. Returns the rows written. */
export async function runHealthJob(db: Db, now: Date): Promise<number> {
  let written = 0;
  await forEachCompany(db, async (companyId) => {
    const checks = await computeHealth(db, companyId, now);
    await saveHealth(db, companyId, checks, now);
    written += checks.length;
  });
  return written;
}

/** The stored states of the company; before the first run, a live check that writes nothing. */
export async function readHealth(db: Db, companyId: CompanyId, now: Date): Promise<Health> {
  const rows = await db.select().from(dataHealth).where(eq(dataHealth.companyId, companyId));
  if (rows.length === 0) {
    const checks = await computeHealth(db, companyId, now);
    return { items: checks.map(({ source, state, message }) => ({ source, state, message, checkedAt: now.toISOString() })) };
  }
  return {
    items: rows
      .sort((a, b) => ORDER.indexOf(a.source) - ORDER.indexOf(b.source))
      .map(({ source, state, detail, checkedAt }) => ({ source, state, message: detail, checkedAt: checkedAt.toISOString() })),
  };
}
