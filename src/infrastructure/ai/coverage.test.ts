import { describe, expect, it } from "vitest";
import { SCOPE_PAGES } from "@/contracts/assistant";
import type { Db } from "@/server/db/client";
import { testActor } from "@/server/test-users";
import { createCoffeeTools } from "./tools";
import { TOOLS_BY_PAGE } from "./scope";

/** Tools that belong to no screen: they search what the company uploaded. */
const GENERAL = ["search_documents"];

const names = (role: "ADMIN" | "USER") =>
  Object.keys(
    createCoffeeTools(testActor("a@x.co", role), { db: {} as Db, now: () => new Date(), news: async () => ({ items: [], feeds: [], fetchedAt: "" }), embed: async () => [] }),
  ).sort();

describe("what the assistant can read", () => {
  it("every screen with data has at least one tool, so the assistant never has to guess it", () => {
    for (const page of SCOPE_PAGES) expect(TOOLS_BY_PAGE[page].length, `${page} has no tool`).toBeGreaterThan(0);
  });

  it("every tool belongs to a screen or is declared general, so the screen scope cannot leave one out", () => {
    const mapped = new Set([...Object.values(TOOLS_BY_PAGE).flat(), ...GENERAL]);
    for (const role of ["ADMIN", "USER"] as const) {
      for (const name of names(role)) expect(mapped.has(name), `${name} is in no screen`).toBe(true);
    }
  });

  it("every mapped tool exists for an Administrator", () => {
    const real = new Set(names("ADMIN"));
    for (const name of [...Object.values(TOOLS_BY_PAGE).flat(), ...GENERAL]) expect(real.has(name), `${name} does not exist`).toBe(true);
  });
});
