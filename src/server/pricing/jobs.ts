import { z } from "zod";
import { bogotaDateKey } from "@/core/time/bogota";
import type { Db } from "../db/client";
import { forEachCompany } from "../db/company-repository";
import { canPublish, computeSnapshot, publishBands } from "./snapshot";

const jobData = z.object({ valueDate: z.iso.date() });

/**
 * pricing.snapshot worker, once per company. `publish`: the band must go out now (data arrived after
 * 17:00). `failure` is returned, not thrown, so one broken company does not hold the others' band.
 */
export async function runSnapshotJob(db: Db, data: unknown, now: Date): Promise<{ valueDate: string; publish: boolean; failure?: unknown }> {
  const { valueDate } = jobData.parse(data);
  const failure = await forEachCompany(db, async (companyId) => void (await computeSnapshot(db, companyId, valueDate))).then(
    () => undefined,
    (error: unknown) => error,
  );
  return { valueDate, publish: await canPublish(db, valueDate, now), ...(failure !== undefined && { failure }) };
}

/** band.publish worker, once per company. The cron sends no data: the day is today. Throws so pg-boss retries. */
export async function runBandJob(db: Db, data: unknown, now: Date): Promise<{ published: number }> {
  const valueDate = jobData.safeParse(data).data?.valueDate ?? bogotaDateKey(now);
  let published = 0;
  let pending = 0;
  await forEachCompany(db, async (companyId) => {
    const result = await publishBands(db, companyId, valueDate, now);
    published += result.published;
    pending += result.pending;
  });
  // No values in the message: logs and dead letters are not for prices.
  if (pending > 0) throw new Error(`band.publish ${valueDate}: ${pending} bands waiting for market data`);
  return { published };
}
