import { describe, expect, it } from "vitest";
import { addCompetitorInput, addPriceInput } from "@/contracts/competition";
import { createTestCompany, hasTestDb, useTestDb } from "../db/test-db";
import { parseEnv } from "../env";
import { defineEndpoint, type EndpointDeps } from "../http/define-endpoint";
import { testActor, testUser } from "../test-users";
import { addCompetitor, addPrice, getCompetition, setCompetitorActive } from "./competition";
import { addCompetitorEndpoint, setCompetitorActiveEndpoint } from "./endpoints";

const ORIGIN = "https://swc.example.co";
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });
const NOW = new Date("2026-11-30T15:00:00Z");
const price = (competitorId: string, extra: object = {}) =>
  addPriceInput.parse({ competitorId, date: "2026-11-29", coffeeType: "pergamino_seco", price: "2000000", unit: "CARGA", ...extra });

describe("competition endpoints", () => {
  const deps: EndpointDeps = { env, findUserByEmail: async () => testUser("user@x.co", "USER") };
  const headers = { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "user@x.co" };

  it.each([
    ["POST", addCompetitorEndpoint, { name: "X", kind: "cooperativa" }],
    ["PATCH", setCompetitorActiveEndpoint, { id: "00000000-0000-4000-8000-000000000001", active: false }],
  ] as const)("only an ADMIN edits the competitor list (%s)", async (method, endpoint, body) => {
    // eslint-disable-next-line typescript/no-explicit-any
    const response = await defineEndpoint(endpoint as any, deps)(new Request(`${ORIGIN}/api/competition/competitors`, { method, headers, body: JSON.stringify(body) }));
    expect(response.status).toBe(403);
  });
});

describe.skipIf(!hasTestDb)("competition (Postgres)", () => {
  const { rollback } = useTestDb();

  it("keeps each company's list and prices apart", () =>
    rollback(async ({ db }) => {
      const [a, b] = [await createTestCompany(db), await createTestCompany(db)];
      const inA = testActor("a@x.co", "ADMIN", { companyId: a });
      const inB = testActor("b@x.co", "ADMIN", { companyId: b });
      const { id } = await addCompetitor(db, addCompetitorInput.parse({ name: "Coop A", kind: "cooperativa" }), inA);
      await addPrice(db, price(id), inA, NOW);

      expect((await getCompetition(db, inB, NOW)).competitors).toEqual([]);
      await expect(addPrice(db, price(id), inB, NOW)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(setCompetitorActive(db, { id, active: false }, inB)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect((await getCompetition(db, inA, NOW)).competitors[0]!.prices).toHaveLength(1);
    }));

  it("marks origin MANUAL, covers only data of the last 7 days, and keeps a USER to 'reportado'", () =>
    rollback(async ({ db }) => {
      const a = await createTestCompany(db);
      const admin = testActor("a@x.co", "ADMIN", { companyId: a });
      const user = testActor("u@x.co", "USER", { companyId: a });
      const add = async (name: string) => (await addCompetitor(db, addCompetitorInput.parse({ name, kind: "cooperativa" }), admin)).id;
      const [fresh, old] = [await add("A fresh"), await add("B old")];
      await add("C silent");
      await addPrice(db, price(fresh, { date: "2026-11-23", confidence: "oficial", sourceUrl: "https://x.co/p" }), user, NOW);
      await addPrice(db, price(old, { date: "2026-11-22" }), admin, NOW);

      const view = await getCompetition(db, user, NOW);
      expect(view.coverage).toEqual({ withData: 1, total: 3 });
      expect(view.competitors.map((c) => c.prices.map((p) => [p.origin, p.stale, p.confidence]))).toEqual([
        [["MANUAL", false, "reportado"]],
        [["MANUAL", true, "reportado"]],
        [],
      ]);
      await expect(addPrice(db, price(fresh, { date: "2026-12-01" }), admin, NOW)).rejects.toMatchObject({ code: "CONFLICT" });
    }));
});
