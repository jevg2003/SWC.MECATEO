import { PgBoss } from "pg-boss";

/** Cron jobs run in Bogotá time (plan §9). */
export const JOBS_TZ = "America/Bogota";

/** F0 probe queue: proves cron + single start. Enabled only with JOBS_HEARTBEAT=on. */
export const HEARTBEAT_QUEUE = "probe.heartbeat";

/**
 * Starts pg-boss once per process. Option names confirmed against pg-boss 12.40 typings:
 * queue `retryLimit`/`retryDelay`/`retryBackoff`/`deadLetter`, send `singletonKey`, `schedule(name, cron, data, { tz })`.
 */
export async function startBoss(connectionString: string): Promise<PgBoss> {
  const boss = new PgBoss(connectionString);
  boss.on("error", (error) => console.error("[jobs] pg-boss error", error));
  await boss.start();
  console.log("[jobs] pg-boss started");

  if (process.env.JOBS_HEARTBEAT === "on") {
    await boss.createQueue(`${HEARTBEAT_QUEUE}.dead`);
    await boss.createQueue(HEARTBEAT_QUEUE, { retryLimit: 1, retryDelay: 5, retryBackoff: true, deadLetter: `${HEARTBEAT_QUEUE}.dead` });
    await boss.schedule(HEARTBEAT_QUEUE, "* * * * *", null, { tz: JOBS_TZ });
    await boss.work(HEARTBEAT_QUEUE, async ([job]) => {
      console.log(`[jobs] heartbeat ran at ${new Date().toISOString()} (job ${job?.id})`);
    });
  }
  return boss;
}
