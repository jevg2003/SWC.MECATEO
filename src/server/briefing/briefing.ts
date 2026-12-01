import { and, eq, inArray } from "drizzle-orm";
import type { BriefingResponse } from "@/contracts/briefing";
import type { CompanyId } from "@/contracts/shared/company";
import { toBand } from "@/core/pricing/band";
import { bogotaDateKey } from "@/core/time/bogota";
import { isBusinessDay, previousBusinessDay } from "@/core/time/business-calendar";
import { checkGrounding } from "@/features/asistente/grounding";
import type { Db } from "../db/client";
import { forEachCompany } from "../db/company-repository";
import { briefing, holiday } from "../db/schema";
import { computeHealth } from "../health/health";
import { bandOptions } from "../pricing/user-band";
import { userBand } from "../pricing/schema";
import { buildBriefing, type BandFact, type BandRange } from "./build";

const PREFERRED_FR = 94;
const MAX_TYPES = 2;

/** The same published band the User reads (user_band): today's and the previous business day's. */
async function bandFacts(db: Db, companyId: CompanyId, today: string, previousDay: string): Promise<BandFact[]> {
  const { coffeeTypes, publishedFr } = await bandOptions(db, companyId);
  const fr = publishedFr.includes(PREFERRED_FR) ? PREFERRED_FR : publishedFr[0];
  if (fr === undefined) return [];
  const rows = await db
    .select()
    .from(userBand)
    .where(and(eq(userBand.companyId, companyId), eq(userBand.fr, fr), inArray(userBand.valueDate, [today, previousDay])));
  const range = (code: string, day: string): BandRange | null => {
    const row = rows.find((r) => r.coffeeType === code && r.valueDate === day);
    if (!row || row.status !== "OK" || row.lowCopCarga === null) return null;
    const band = toBand(row.lowCopCarga, row.stepCopCarga);
    return { low: band.lowCopCarga, high: band.highCopCarga };
  };
  return coffeeTypes.slice(0, MAX_TYPES).map(({ code, name }) => ({ coffee: name, fr, today: range(code, today), previous: range(code, previousDay) }));
}

/** Writes today's summary for each company. Throws when a band is still missing so the queue retries and overwrites it. */
export async function runBriefingJob(db: Db, now: Date): Promise<number> {
  const today = bogotaDateKey(now);
  const holidays = new Set((await db.select({ date: holiday.date }).from(holiday)).map((h) => h.date));
  if (!isBusinessDay(today, holidays)) return 0;
  const previousDay = previousBusinessDay(today, holidays);
  let written = 0;
  let waiting = 0;
  await forEachCompany(db, async (companyId) => {
    const [bands, checks] = await Promise.all([bandFacts(db, companyId, today, previousDay), computeHealth(db, companyId, now)]);
    const { text, evidence } = buildBriefing({ bands, lacking: checks.filter((c) => c.state !== "ok").map((c) => c.source) });
    // Plan: a summary with a figure the evidence does not back is not published.
    const check = checkGrounding(text, [JSON.stringify(evidence)]);
    if (check.ungrounded.length > 0) throw new Error(`briefing.daily: ${check.ungrounded.length} figures without evidence`);
    const values = { companyId, day: today, text, evidence, createdAt: now };
    await db.insert(briefing).values(values).onConflictDoUpdate({ target: [briefing.companyId, briefing.day], set: { text, evidence, createdAt: now } });
    written++;
    if (bands.some((band) => band.today === null)) waiting++;
  });
  if (waiting > 0) throw new Error(`briefing.daily ${today}: ${waiting} companies without today's band`);
  return written;
}

export async function readBriefing(db: Db, companyId: CompanyId, now: Date): Promise<BriefingResponse> {
  const [row] = await db
    .select()
    .from(briefing)
    .where(and(eq(briefing.companyId, companyId), eq(briefing.day, bogotaDateKey(now))));
  return { briefing: row ? { day: row.day, text: row.text, createdAt: row.createdAt.toISOString() } : null };
}
