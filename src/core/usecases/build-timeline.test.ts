import { describe, expect, it } from "vitest";
import type { NewsItem } from "../domain/news";
import { buildTimeline } from "./build-timeline";
import { makeBriefingSignal } from "./test-data";

const provenance = {
  sourceId: "news-rss" as const,
  url: "https://example.test",
  fetchedAt: "2026-10-20T15:00:00.000Z",
  license: "n/a",
  attribution: "test",
};

const news: NewsItem = {
  id: "n1",
  title: "Titular",
  url: "https://news.test/1",
  outlet: "Medio",
  publishedAt: "2026-10-15T12:00:00.000Z",
  via: "rss",
  matchedTerms: ["café"],
  matches: [{ groupId: "coffee", term: "café" }],
  provenance,
};

describe("buildTimeline", () => {
  const events = buildTimeline({
    signals: [makeBriefingSignal("s1", "2026-10-18T05:00:00.000Z", { dimension: "market" }), makeBriefingSignal("s0", "2026-10-01T05:00:00.000Z")],
    news: [news],
  });

  it("merges signals and news, newest first", () => {
    expect(events.map((event) => event.id)).toEqual(["signal:s1", "news:n1", "signal:s0"]);
  });

  it("labels each event with its dimension and kind", () => {
    const byId = Object.fromEntries(events.map((event) => [event.id, [event.dimension, event.kind]]));
    expect(byId).toMatchObject({ "signal:s1": ["market", "signal"], "news:n1": ["news", "news"] });
  });

  it("keeps the link and provenance of each event", () => {
    const item = events.find((event) => event.id === "news:n1");
    expect(item?.url).toBe("https://news.test/1");
    expect(item?.provenance[0].sourceId).toBe("news-rss");
  });

  it("orders ties by id so the result is stable", () => {
    const tie = buildTimeline({
      signals: [makeBriefingSignal("b", "2026-10-18T05:00:00.000Z"), makeBriefingSignal("a", "2026-10-18T05:00:00.000Z")],
      news: [],
    });
    expect(tie.map((event) => event.id)).toEqual(["signal:a", "signal:b"]);
  });
});
