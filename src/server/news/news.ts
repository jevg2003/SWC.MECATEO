import { and, desc, gte, inArray, sql } from "drizzle-orm";
import { buildNewsSettingsTermGroups, NEWS_SETTINGS } from "@/core/news/settings";
import { bogotaDateKey } from "@/core/time/bogota";
import type { SourceFlags } from "@/infrastructure/flags";
import { createFetcher } from "@/infrastructure/http/fetcher";
import { GOOGLE_NEWS_ID, NEWS_FEEDS, type NewsSourceId } from "@/infrastructure/sources/rss/feeds";
import { isRelevant, loadNews, type FeedHealth, type NewsResponse } from "@/infrastructure/sources/rss/service";
import type { Db } from "../db/client";
import { newsFeedStatus, newsItem } from "../db/schema";

const FEED_TIMEOUT_MS = 12_000;
/** More than the closed list of feeds can return at once: the capture stores everything they list. */
const CAPTURE_LIMIT = 5000;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Reads the enabled feeds and stores the headlines not seen before: the canonical link is the key, so the
 * first capture of an article stays. Source switches (Google News is off by default) apply here too.
 */
export async function captureNews(db: Db, { fetchImpl, flags, now }: { fetchImpl?: typeof fetch; flags: SourceFlags; now: Date }) {
  const termGroups = buildNewsSettingsTermGroups(NEWS_SETTINGS);
  const fetcher = createFetcher({ fetchImpl, timeoutMs: FEED_TIMEOUT_MS, retryDelayMs: 0 });
  const { items, feeds } = await loadNews({ fetcher, now, flags, limit: CAPTURE_LIMIT, termGroups });

  const rows = items.map(({ publishedAt, ...item }) => ({ ...item, publishedAt: new Date(publishedAt), capturedAt: now, coffee: isRelevant(item, termGroups) }));
  const inserted = rows.length === 0 ? [] : await db.insert(newsItem).values(rows).onConflictDoNothing().returning({ url: newsItem.url });

  const checked = feeds.filter((feed) => feed.status !== "disabled");
  for (const { id, outlet, status, httpStatus, message } of checked) {
    const row = { outlet, status: status as "ok" | "error", httpStatus: httpStatus ?? null, message: message ?? null, checkedAt: now, ...(status === "ok" && { lastOkAt: now }) };
    await db.insert(newsFeedStatus).values({ feedId: id, ...row }).onConflictDoUpdate({ target: newsFeedStatus.feedId, set: row });
  }
  const failed = checked.filter((feed) => feed.status === "error").length;
  return { inserted: inserted.length, failed, ok: checked.length - failed };
}

export interface ReadNewsOptions {
  flags: SourceFlags;
  /** One source of the closed list; absent means all of them. */
  feed?: NewsSourceId;
  limit: number;
  now: Date;
}

/** Stored headlines of the last 12 months, newest first. When the limit cuts, coffee headlines stay. */
export async function readNews(db: Db, { flags, feed, limit, now }: ReadNewsOptions): Promise<NewsResponse> {
  const sources = [...NEWS_FEEDS.map(({ id, outlet }) => ({ id: id as string, outlet: outlet as string })), { id: GOOGLE_NEWS_ID, outlet: "Google News" }].filter(
    (source) => !feed || source.id === feed,
  );
  const isOn = (id: string) => (id === GOOGLE_NEWS_ID ? flags.googleNews : flags.newsRss);
  const enabled = sources.filter((source) => isOn(source.id)).map((source) => source.id);

  const rows = await db
    .select()
    .from(newsItem)
    .where(and(inArray(newsItem.feedId, enabled), gte(newsItem.publishedAt, new Date(now.getTime() - YEAR_MS))))
    .orderBy(desc(newsItem.coffee), desc(newsItem.publishedAt), newsItem.url)
    .limit(limit);
  const items = rows
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.id.localeCompare(b.id))
    .map(({ id, title, url, outlet, publishedAt, via, feedId }) => ({ id, title, url, outlet, publishedAt: publishedAt.toISOString(), via, feedId }));

  const statuses = await db.select().from(newsFeedStatus);
  const counts = new Map(
    (await db.select({ feedId: newsItem.feedId, count: sql<number>`count(*)::int` }).from(newsItem).groupBy(newsItem.feedId)).map((row) => [row.feedId, row.count]),
  );
  const feeds = sources.map(({ id, outlet }): FeedHealth => {
    const base = { id, outlet };
    if (!isOn(id)) return { ...base, status: "disabled", count: 0, message: "Fuente desactivada." };
    const status = statuses.find((row) => row.feedId === id);
    const count = counts.get(id) ?? 0;
    if (!status) return { ...base, status: "error", count, message: "Todavía no se ha capturado." };
    if (status.status === "ok") return { ...base, status: "ok", count };
    const since = status.lastOkAt ? `Datos desactualizados: última captura correcta el ${bogotaDateKey(status.lastOkAt)}.` : "Nunca se ha podido capturar.";
    return { ...base, status: "error", count, ...(status.httpStatus && { httpStatus: status.httpStatus }), message: [status.message, since].filter(Boolean).join(" ") };
  });

  // The last time any enabled source answered: what the screens show as the age of the data.
  const lastOk = statuses.filter((row) => enabled.includes(row.feedId) && row.lastOkAt).map((row) => row.lastOkAt!.getTime());
  return { items, feeds, fetchedAt: (lastOk.length > 0 ? new Date(Math.max(...lastOk)) : now).toISOString() };
}
