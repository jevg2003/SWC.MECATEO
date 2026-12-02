import { describe, expect, it, vi } from "vitest";
import { SessionExpiredError, createChatFetch, historyToSend } from "./chat-fetch";

describe("createChatFetch", () => {
  it("adds X-Requested-With so Cloudflare Access answers an expired session with a 401", async () => {
    const base = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await createChatFetch(base)("/api/chat", { method: "POST", headers: { "content-type": "application/json" } });
    const headers = new Headers(base.mock.calls[0]?.[1]?.headers);
    expect(headers.get("X-Requested-With")).toBe("XMLHttpRequest");
    expect(headers.get("content-type")).toBe("application/json");
  });

  it("returns successful and non-auth error responses untouched", async () => {
    const base = vi.fn().mockResolvedValue(new Response("{}", { status: 503 }));
    expect((await createChatFetch(base)("/api/chat")).status).toBe(503);
  });

  it.each([401, 403])("throws SessionExpiredError on a %s", async (status) => {
    const base = vi.fn().mockResolvedValue(new Response("", { status }));
    await expect(createChatFetch(base)("/api/chat")).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

describe("historyToSend", () => {
  const message = (id: number, text: string) => ({ id: String(id), role: "user" as const, parts: [{ type: "step-start" as const }, { type: "text" as const, text }] });

  it("keeps the text of the last 40 turns and fits the request budget", () => {
    const short = historyToSend(Array.from({ length: 60 }, (_, i) => message(i, "hola")));
    expect(short.map((m) => m.id)).toEqual(Array.from({ length: 40 }, (_, i) => String(i + 20)));
    expect(short[0]?.parts).toEqual([{ type: "text", text: "hola" }]);

    const long = historyToSend(Array.from({ length: 40 }, (_, i) => message(i, "a".repeat(20_000))));
    expect(JSON.stringify(long).length).toBeLessThanOrEqual(300 * 1024);
    expect(long.at(-1)?.id).toBe("39");
  });
});
