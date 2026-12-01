import { describe, expect, it } from "vitest";
import { newsFeedStatus, newsItem } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { captureNews, readNews } from "./news";

const NOW = new Date("2026-11-30T15:00:00.000Z");
const LATER = new Date("2026-12-01T15:00:00.000Z");
const FLAGS = { newsRss: true, googleNews: false, fncPdf: false, nyCoffee: false };

const rss = (...items: [title: string, link: string][]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel>${items
    .map(([title, link]) => `<item><title>${title}</title><link>${link}</link><pubDate>Mon, 30 Nov 2026 09:00:00 GMT</pubDate></item>`)
    .join("")}</channel></rss>`;

/** Only Portafolio answers, with `xml`; `null` makes every feed fail. */
const feeds = (xml: string | null) =>
  (async (input: RequestInfo | URL) =>
    xml && String(input).includes("portafolio") ? new Response(xml, { status: 200 }) : new Response("down", { status: 503 })) as typeof fetch;

describe.skipIf(!hasTestDb)("persisted news (Postgres)", () => {
  const { rollback } = useTestDb();
  const read = { flags: FLAGS, limit: 100, now: LATER };

  it("stores one row per article: tracking parameters and later captures add nothing and keep the first capture", () =>
    rollback(async ({ db }) => {
      await db.delete(newsItem);
      const first = rss(["Sube el café", "https://x.co/a?utm_source=rss"], ["Sube el café otra vez", "https://x.co/a#top"]);
      expect(await captureNews(db, { fetchImpl: feeds(first), flags: FLAGS, now: NOW })).toMatchObject({ inserted: 1 });
      const second = rss(["Sube el café (actualizado)", "https://x.co/a"], ["La roya vuelve", "https://x.co/b"]);
      expect(await captureNews(db, { fetchImpl: feeds(second), flags: FLAGS, now: LATER })).toMatchObject({ inserted: 1 });

      const rows = await db.select().from(newsItem).orderBy(newsItem.url);
      expect(rows.map((row) => [row.url, row.title, row.capturedAt])).toEqual([
        ["https://x.co/a", "Sube el café", NOW],
        ["https://x.co/b", "La roya vuelve", LATER],
      ]);
      expect(rows[0]).toMatchObject({ outlet: "Portafolio", feedId: "portafolio", via: "rss", publishedAt: new Date("2026-11-30T09:00:00Z") });
    }));

  it("keeps serving the last data when a source fails, and says since when", () =>
    rollback(async ({ db }) => {
      await db.delete(newsItem);
      await db.delete(newsFeedStatus);
      await captureNews(db, { fetchImpl: feeds(rss(["Sube el café", "https://x.co/a"])), flags: FLAGS, now: NOW });
      await captureNews(db, { fetchImpl: feeds(null), flags: FLAGS, now: LATER });

      const body = await readNews(db, read);
      expect(body.items.map((item) => item.url)).toEqual(["https://x.co/a"]);
      expect(body.fetchedAt).toBe(NOW.toISOString());
      expect(body.feeds.find((feed) => feed.id === "portafolio")).toMatchObject({ status: "error", httpStatus: 503, message: expect.stringContaining("2026-11-30") });
    }));

  it("a switched-off source is reported as disabled and its stored headlines are not served", () =>
    rollback(async ({ db }) => {
      await db.delete(newsItem);
      await captureNews(db, { fetchImpl: feeds(rss(["Sube el café", "https://x.co/a"])), flags: FLAGS, now: NOW });
      const body = await readNews(db, { ...read, flags: { ...FLAGS, newsRss: false } });
      expect(body.items).toEqual([]);
      expect(body.feeds.every((feed) => feed.status === "disabled")).toBe(true);
    }));
});
