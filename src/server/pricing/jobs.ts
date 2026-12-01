import { z } from "zod";
import { bogotaDateKey } from "@/core/time/bogota";
import type { Db } from "../db/client";
import { canPublish, computeSnapshot, publishBands } from "./snapshot";

const jobData = z.object({ valueDate: z.iso.date() });

/** pricing.snapshot worker. True when the band must be published now (data arrived after 17:00). */
export async function runSnapshotJob(db: Db, data: unknown, now: Date): Promise<{ valueDate: string; publish: boolean }> {
  const { valueDate } = jobData.parse(data);
  await computeSnapshot(db, valueDate);
  return { valueDate, publish: await canPublish(db, valueDate, now) };
}

/** band.publish worker. The cron sends no data: the day is today. Throws so pg-boss retries. */
export async function runBandJob(db: Db, data: unknown, now: Date): Promise<{ published: number }> {
  const valueDate = jobData.safeParse(data).data?.valueDate ?? bogotaDateKey(now);
  const { published, pending } = await publishBands(db, valueDate, now);
  // No values in the message: logs and dead letters are not for prices.
  if (pending > 0) throw new Error(`band.publish ${valueDate}: ${pending} bands waiting for market data`);
  return { published };
}
