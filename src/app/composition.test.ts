import { describe, expect, it, vi } from "vitest";
import { NEWS_SETTINGS, buildNewsSettingsTermGroups } from "@/core/news/settings";
import { createFetcher } from "@/infrastructure/http/fetcher";
import { createContainer } from "./composition";

describe("createContainer", () => {
  it("wires a clock, a logger and the news adapter, and nothing else", () => {
    const container = createContainer();
    expect(Object.keys(container)).toEqual(["clock", "logger", "news"]);
    expect(container.clock.now()).toBeInstanceOf(Date);
    expect(typeof container.logger.info).toBe("function");
  });

  it("wires the news adapter", async () => {
    const body = {
      items: [{ id: "news:aaaaaaaa", title: "Titular", url: "https://www.portafolio.co/a", outlet: "Portafolio", publishedAt: "2026-10-20T10:00:00.000Z", via: "rss", feedId: "portafolio" }],
      feeds: [{ id: "portafolio", outlet: "Portafolio", status: "ok", count: 1 }],
      fetchedAt: "2026-10-20T11:00:00.000Z",
    };
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
    const container = createContainer({ fetcher: createFetcher({ fetchImpl, retryDelayMs: 0 }) });
    const result = await container.news.fetch({ termGroups: buildNewsSettingsTermGroups(NEWS_SETTINGS) }, { now: container.clock.now() });
    expect(result.ok).toBe(true);
  });
});
