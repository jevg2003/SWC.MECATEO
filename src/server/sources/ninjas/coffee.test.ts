import { describe, expect, it } from "vitest";
import { fetchNyCoffee } from "./coffee";

const answer = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const NOW = new Date("2026-12-01T20:00:00Z");

describe("fetchNyCoffee", () => {
  it("reads the price and the Bogotá day of its timestamp, and sends the key in a header", async () => {
    let seen: RequestInit | undefined;
    const fetcher = (async (_url: string, init?: RequestInit) => {
      seen = init;
      return new Response(JSON.stringify({ exchange: "ICE", name: "Coffee", price: 263.4512, updated: Date.parse("2026-12-02T02:00:00Z") / 1000 }));
    }) as unknown as typeof fetch;
    expect(await fetchNyCoffee("k", NOW, fetcher)).toEqual({ price: "263.45", valueDate: "2026-12-01" });
    expect((seen?.headers as Record<string, string>)["X-Api-Key"]).toBe("k");
  });

  it.each([
    ["a failing answer", answer({}, 500)],
    ["a body without price", answer({ name: "x" })],
    ["a price in another unit", answer({ price: 2.63 })],
    ["a price that is not a number", answer({ price: "263" })],
  ])("refuses %s and stores nothing", async (_name, fetcher) => {
    await expect(fetchNyCoffee("k", NOW, fetcher)).rejects.toThrow();
  });
});
