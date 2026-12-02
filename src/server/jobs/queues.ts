import type { PgBoss, Queue } from "pg-boss";
import { z } from "zod";
import { bogotaDateKey } from "@/core/time/bogota";
import { getDb, getPool, inTransaction } from "../db/client";
import { activeCompanyIds } from "../db/company-repository";
import { readFlags } from "@/infrastructure/flags";
import { captureNews } from "../news/news";
import { runBandJob, runSnapshotJob } from "../pricing/jobs";
import { runBriefingJob } from "../briefing/briefing";
import { runHealthJob } from "../health/health";
import { ingestDocument } from "../rag/documents";
import { embed } from "../rag/embed";
import { evaluateSignals } from "../signals/evaluate";
import { captureFnc } from "../sources/fnc/capture-fnc";
import { captureHistory } from "../sources/fnc/history";
import { captureNy } from "../sources/ninjas/capture-ny";
import { readSetting } from "../settings/settings";
import { captureTrm } from "../sources/trm/capture-trm";

/** Cron jobs run in Bogotá time (plan §9). */
export const JOBS_TZ = "America/Bogota";

export const CAPTURE_TRM_QUEUE = "capture.trm";
export const PRICING_SNAPSHOT_QUEUE = "pricing.snapshot";
export const BAND_PUBLISH_QUEUE = "band.publish";
export const SIGNALS_EVALUATE_QUEUE = "signals.evaluate";
export const RAG_INGEST_QUEUE = "rag.ingest";
export const NEWS_CAPTURE_QUEUE = "news.capture";
export const CAPTURE_FNC_QUEUE = "capture.fnc";
export const CAPTURE_FNC_HISTORY_QUEUE = "capture.fnc.history";
export const CAPTURE_NY_QUEUE = "capture.ny";
export const DATA_HEALTH_QUEUE = "data.health";
export const BRIEFING_DAILY_QUEUE = "briefing.daily";

/** Plan §9. retryDelay is in seconds; every queue has its `<queue>.dead`. */
const QUEUES: Record<string, Omit<Queue, "name">> = {
  // `exclusive`: one queued-or-active job per singletonKey, so a repeated send is a no-op.
  [CAPTURE_TRM_QUEUE]: { policy: "exclusive", retryLimit: 6, retryDelay: 1800, retryBackoff: true },
  [PRICING_SNAPSHOT_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 60, retryBackoff: true },
  // No backoff: every 30 minutes while the day has no market data.
  [BAND_PUBLISH_QUEUE]: { policy: "exclusive", retryLimit: 6, retryDelay: 1800 },
  [SIGNALS_EVALUATE_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 60, retryBackoff: true },
  [RAG_INGEST_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 60, retryBackoff: true },
  [NEWS_CAPTURE_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 600, retryBackoff: true },
  // Three scheduled runs a day: the sheet is published at a time the FNC does not state, and a repeat adds nothing.
  [CAPTURE_FNC_QUEUE]: { policy: "exclusive", retryLimit: 2, retryDelay: 1800 },
  [CAPTURE_NY_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 1800, retryBackoff: true },
  [CAPTURE_FNC_HISTORY_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 1800, retryBackoff: true },
  // The next hourly run is the retry of a check that failed.
  [DATA_HEALTH_QUEUE]: { policy: "exclusive", retryLimit: 1, retryDelay: 300 },
  // Retries every 10 minutes while a band is still missing: the summary is overwritten once it is there.
  [BRIEFING_DAILY_QUEUE]: { policy: "exclusive", retryLimit: 3, retryDelay: 600 },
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
  // The FNC capture is decided by the server environment alone: FEATURE_FNC_PDF. Off, nothing runs and no request leaves.
  await boss.schedule(CAPTURE_FNC_QUEUE, "0 9,12,16 * * 1-5", null, { tz: JOBS_TZ, singletonKey: CAPTURE_FNC_QUEUE });
  await boss.work(CAPTURE_FNC_QUEUE, async () => {
    if (!readFlags().fncPdf) return;
    const [companyId] = await activeCompanyIds(getDb());
    if (!companyId) return;
    const result = await inTransaction(getPool(), (tx) => captureFnc(tx, boss, companyId));
    console.log(`[capture.fnc] ${result.status}${result.status === "saved" ? ` ${result.valueDate}, ${result.created} new` : ""}`);
  });
  // The daily history since 2003 comes in the FNC workbook; a month apart is enough and a repeat adds nothing.
  await boss.schedule(CAPTURE_FNC_HISTORY_QUEUE, "0 6 2 * *", null, { tz: JOBS_TZ, singletonKey: CAPTURE_FNC_HISTORY_QUEUE });
  await boss.work(CAPTURE_FNC_HISTORY_QUEUE, async () => {
    if (!readFlags().fncPdf) return;
    const result = await captureHistory(getDb());
    console.log(`[capture.fnc.history] read ${result.read}, inserted ${result.inserted}`);
  });
  // Catch up on start so a fresh deploy has data now and not at the next run; the key keeps it once per day and per month.
  if (readFlags().fncPdf) {
    const today = bogotaDateKey(new Date());
    await boss.send(CAPTURE_FNC_QUEUE, null, { singletonKey: `fnc:${today}` });
    await boss.send(CAPTURE_FNC_HISTORY_QUEUE, null, { singletonKey: `fnc-history:${today.slice(0, 7)}` });
  }
  // New York close from a second source, after the market closes; the FNC sheet stays the official one. Needs NINJAS_API_KEY.
  await boss.schedule(CAPTURE_NY_QUEUE, "30 17 * * 1-5", null, { tz: JOBS_TZ, singletonKey: CAPTURE_NY_QUEUE });
  await boss.work(CAPTURE_NY_QUEUE, async () => {
    const key = process.env.NINJAS_API_KEY?.trim();
    if (!readFlags().nyCoffee || !key) return;
    const [companyId] = await activeCompanyIds(getDb());
    if (!companyId) return;
    const result = await inTransaction(getPool(), async (tx) => {
      const { variationWarningPct } = await readSetting(tx.db, companyId, "market.sources");
      return captureNy(tx, boss, key, variationWarningPct);
    });
    console.log(`[capture.ny] ${result.valueDate} ${result.created ? "saved" : "already had one"}`);
  });
  if (readFlags().nyCoffee) await boss.send(CAPTURE_NY_QUEUE, null, { singletonKey: `ny:${bogotaDateKey(new Date())}` });
  // Twice a day: the feeds list only their latest headlines.
  await boss.schedule(NEWS_CAPTURE_QUEUE, "0 6,15 * * *", null, { tz: JOBS_TZ, singletonKey: NEWS_CAPTURE_QUEUE });
  await boss.work(NEWS_CAPTURE_QUEUE, async () => {
    const { inserted, ok, failed } = await captureNews(getDb(), { flags: readFlags(), now: new Date() });
    console.log(`[news.capture] inserted ${inserted}, feeds ok ${ok}, failed ${failed}`);
    // Retry only when nothing answered; a single failing feed is recorded and shown.
    if (ok === 0 && failed > 0) throw new Error("news.capture: no feed answered");
  });
  // Catch up on start; inserting the same headlines again adds nothing.
  await boss.send(NEWS_CAPTURE_QUEUE, null, { singletonKey: NEWS_CAPTURE_QUEUE });
  // Every hour of the business day, 07:00 to 18:00 Bogota: compares what is expected with what is stored.
  await boss.schedule(DATA_HEALTH_QUEUE, "0 7-18 * * 1-5", null, { tz: JOBS_TZ, singletonKey: DATA_HEALTH_QUEUE });
  await boss.work(DATA_HEALTH_QUEUE, async () => {
    console.log(`[data.health] wrote ${await runHealthJob(getDb(), new Date())} rows`);
  });
  // Catch up on start so a fresh deploy shows its state now; the key keeps one run queued or active.
  await boss.send(DATA_HEALTH_QUEUE, null, { singletonKey: DATA_HEALTH_QUEUE });
  // Five minutes after the band, so the summary reads it. A holiday writes nothing.
  await boss.schedule(BRIEFING_DAILY_QUEUE, "5 17 * * 1-5", null, { tz: JOBS_TZ, singletonKey: BRIEFING_DAILY_QUEUE });
  await boss.work(BRIEFING_DAILY_QUEUE, async () => {
    console.log(`[briefing.daily] wrote ${await runBriefingJob(getDb(), new Date())} summaries`);
  });
  // The static key keeps one run queued or active; the alert unique key makes it idempotent per day.
  await boss.schedule(SIGNALS_EVALUATE_QUEUE, "30 17 * * 1-5", null, { tz: JOBS_TZ, singletonKey: SIGNALS_EVALUATE_QUEUE });
  await boss.work(SIGNALS_EVALUATE_QUEUE, async () => {
    const written = await evaluateSignals(getDb(), new Date());
    console.log(`[signals.evaluate] wrote ${written} alerts`);
  });
  await boss.work(PRICING_SNAPSHOT_QUEUE, async ([job]) => {
    const { valueDate, publish, failure } = await runSnapshotJob(getDb(), job?.data, new Date());
    if (publish) await boss.send(BAND_PUBLISH_QUEUE, { valueDate }, { singletonKey: `band:${valueDate}` });
    if (failure) throw failure;
  });
  await boss.schedule(BAND_PUBLISH_QUEUE, "0 17 * * 1-5", null, { tz: JOBS_TZ, singletonKey: BAND_PUBLISH_QUEUE });
  await boss.work(BAND_PUBLISH_QUEUE, async ([job]) => {
    const { published } = await runBandJob(getDb(), job?.data, new Date());
    console.log(`[band.publish] published ${published} bands`);
  });
  // One document at a time: embeddings share the CPU with the web server.
  await boss.work(RAG_INGEST_QUEUE, { batchSize: 1, localConcurrency: 1 }, async ([job]) => {
    const { documentId } = z.object({ documentId: z.uuid() }).parse(job?.data);
    await ingestDocument((work) => inTransaction(getPool(), (tx) => work(tx.db)), documentId, embed);
  });
}
