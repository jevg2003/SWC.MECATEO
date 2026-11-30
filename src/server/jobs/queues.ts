import type { PgBoss, Queue } from "pg-boss";
import { bogotaDateKey } from "@/core/time/bogota";
import { getDb } from "../db/client";
import { evaluateSignals } from "../signals/evaluate";
import { captureTrm } from "../sources/trm/capture-trm";

/** Cron jobs run in Bogotá time (plan §9). */
export const JOBS_TZ = "America/Bogota";

export const CAPTURE_TRM_QUEUE = "capture.trm";
export const PRICING_SNAPSHOT_QUEUE = "pricing.snapshot";
export const SIGNALS_EVALUATE_QUEUE = "signals.evaluate";

/** Plan §9. retryDelay is in seconds; every queue has its `<queue>.dead`. */
const QUEUES: Record<string, Omit<Queue, "name">> = {
  // `exclusive`: one queued-or-active job per singletonKey, so a repeated send is a no-op.
  [CAPTURE_TRM_QUEUE]: { policy: "exclusive", retryLimit: 6, retryDelay: 1800, retryBackoff: true },
  [PRICING_SNAPSHOT_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 60, retryBackoff: true },
  [SIGNALS_EVALUATE_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 60, retryBackoff: true },
};

export async function createQueues(boss: PgBoss): Promise<void> {
  for (const [name, options] of Object.entries(QUEUES)) {
    await boss.createQueue(`${name}.dead`);
    await boss.createQueue(name, { ...options, deadLetter: `${name}.dead` });
  }
}

/** Queues, crons and workers of the app. Called once per process from startBoss. */
export async function registerJobs(boss: PgBoss): Promise<void> {
  await createQueues(boss);
  await boss.schedule(CAPTURE_TRM_QUEUE, "0 7 * * *", null, { tz: JOBS_TZ });
  await boss.work(CAPTURE_TRM_QUEUE, async () => {
    const result = await captureTrm(getDb());
    console.log(`[capture.trm] received ${result.received}, inserted ${result.inserted}`);
  });
  // Catch up on start so a fresh deploy does not wait for 07:00; the key keeps it once per day.
  await boss.send(CAPTURE_TRM_QUEUE, null, { singletonKey: `trm:${bogotaDateKey(new Date())}` });
  // The static key keeps one run queued or active; the alert unique key makes it idempotent per day.
  await boss.schedule(SIGNALS_EVALUATE_QUEUE, "30 17 * * 1-5", null, { tz: JOBS_TZ, singletonKey: SIGNALS_EVALUATE_QUEUE });
  await boss.work(SIGNALS_EVALUATE_QUEUE, async () => {
    const written = await evaluateSignals(getDb(), new Date());
    console.log(`[signals.evaluate] wrote ${written} alerts`);
  });
  // shortcut: pricing.snapshot only queues jobs until F4 adds its worker (pmp_result does not exist yet).
}
