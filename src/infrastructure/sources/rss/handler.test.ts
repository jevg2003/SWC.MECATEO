import { describe, expect, it, vi } from "vitest";
import { TEST_TERM_GROUPS } from "./test-term-groups";
import { POST } from "@/app/api/news/route";
import { handleNewsRequest } from "./handler";

// The registration guard has its own tests (src/server/http/require-user.test.ts).
vi.mock("@/server/http/require-user", () => ({ requireRegistered: async () => null }));

// Reading the stored headlines is tested against Postgres in src/server/news/news.test.ts.
const load = vi.fn(async () => ({ items: [], feeds: [], fetchedAt: "2026-10-21T01:00:00.000Z" }));

const post = (body: unknown) =>
  new Request("http://localhost/api/news", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json" } });

const call = (fields: Record<string, unknown> = {}) => handleNewsRequest(post({ termGroups: TEST_TERM_GROUPS, ...fields }), { load });

describe("POST /api/news", () => {
  it("rejects a feed id outside the closed list, a client URL and an invalid limit, without reading", async () => {
    load.mockClear();
    for (const fields of [{ feed: "unknown" }, { url: "http://169.254.169.254/latest" }, { feed: "http://evil.test/rss" }, { limit: 0 }, { limit: 5000 }, { limit: "abc" }]) {
      expect((await call(fields)).status).toBe(400);
    }
    expect(load).not.toHaveBeenCalled();
  });

  it("passes the feed and the limit to the reader and is never cached", async () => {
    load.mockClear();
    const response = await call({ feed: "portafolio", limit: 3 });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(load).toHaveBeenCalledWith({ feed: "portafolio", limit: 3 });
    await call({ termGroups: undefined });
    expect(load).toHaveBeenLastCalledWith({ feed: undefined, limit: 150 });
  });

  it("the route handler itself rejects an unknown feed id", async () => {
    const response = await POST(post({ feed: "unknown" }));
    expect(response.status).toBe(400);
  });

  it("rejects a body that is not JSON or is too large, and oversized term groups", async () => {
    expect((await handleNewsRequest(post("{nope"), { load })).status).toBe(400);
    expect((await handleNewsRequest(post(" ".repeat(70 * 1024)), { load })).status).toBe(413);
    const oversized = [{ id: "a", label: "A", terms: Array.from({ length: 41 }, (_, index) => `t${index}`) }];
    expect((await call({ termGroups: oversized })).status).toBe(400);
  });
});
