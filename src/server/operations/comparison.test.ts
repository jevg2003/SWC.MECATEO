import { describe, expect, it } from "vitest";
import { operationInputSchema } from "@/contracts/operations";
import { saveCosts } from "../pricing/admin";
import { exampleCosts } from "../pricing/test-fixtures";
import { addCompetitor, addPrice } from "../competition/competition";
import { initialCompanyId, hasTestDb, useTestDb } from "../db/test-db";
import { eq } from "drizzle-orm";
import { quote } from "../db/schema";
import { testActor } from "../test-users";
import { compareWithMarket } from "./comparison";
import { createOperation } from "./operations";
import { api, purchase, USER } from "./test-kit";

/** R-13: own purchases and sales against FNC and competitor prices. No costs or margins. */
describe.skipIf(!hasTestDb)("comparison with the market (Postgres)", () => {
  const { rollback } = useTestDb();
  const period = { from: "2030-03-01", to: "2030-03-31", coffeeType: "pergamino_seco" };

  async function seed(db: Parameters<typeof initialCompanyId>[0]) {
    const companyId = await initialCompanyId(db);
    const actor = testActor(USER, "ADMIN", { companyId });
    const now = new Date("2030-04-01T12:00:00Z");
    const register = (extra: object) =>
      createOperation(db, operationInputSchema.parse({ ...purchase, fecha: "2020-03-05", ...extra }), actor);
    await register({ cantidad: "10", precio_unitario: "2000000" });
    await register({ cantidad: "30", precio_unitario: "2200000", contraparte: "Otra" });
    await register({ tipo_operacion: "VENTA", tipo_venta: "NACIONAL", precio_unitario: "20000", unidad_precio: "KG" });
    // The loaded FNC history covers 2020 too: the test sets its own FNC prices (rolled back with the transaction).
    await db.delete(quote).where(eq(quote.indicator, "FNC_FR94"));
    for (const [valueDate, value] of [["2020-03-04", "2000000"], ["2020-03-06", "2200000"]] as const) {
      await db.insert(quote).values({ indicator: "FNC_FR94", valueDate, value, unit: "COP/carga", source: "manual", version: 99 });
    }
    const { id } = await addCompetitor(db, { name: "Rival R13", kind: "cooperativa", url: null, region: null }, actor);
    await addPrice(db, { competitorId: id, date: "2020-03-10", point: null, coffeeType: "pergamino_seco", price: "16000", unit: "KG", fr: null, sourceUrl: null, confidence: "reportado" }, actor, now);
  }

  it("averages own prices by kilogram and compares them with FNC and competitors", () =>
    rollback(async ({ db }) => {
      await seed(db);
      const result = await compareWithMarket(db, await initialCompanyId(db), { ...period, from: "2020-03-01", to: "2020-03-31" });

      expect(result.market).toEqual({ fncCopCarga: "2100000", days: 2 });
      expect(result.competitors).toEqual({ copCarga: "2000000", prices: 1 });
      expect(result.purchases).toEqual({ count: 2, excluded: 0, kg: "5000", avgCopCarga: "2150000", vsFncPct: "2.4", vsCompetitorsPct: "7.5" });
      expect(result.sales).toEqual({ count: 1, excluded: 0, kg: "1250", avgCopCarga: "2500000", vsFncPct: "19.0", vsCompetitorsPct: "25.0" });
    }));

  it("gives a USER the same public figures and no cost, margin or own-structure field", () =>
    rollback(async (tx) => {
      await seed(tx.db);
      await saveCosts(tx.db, await initialCompanyId(tx.db), exampleCosts(), "a@x.co", new Date());
      const response = await api(tx).comparison(USER, "from=2020-03-01&to=2020-03-31");

      expect(response.status).toBe(200);
      expect(Object.keys(response.body).sort()).toEqual(["coffeeType", "competitors", "from", "market", "purchases", "sales", "to"]);
      expect(Object.keys(response.body.sales).sort()).toEqual(["avgCopCarga", "count", "excluded", "kg", "vsCompetitorsPct", "vsFncPct"]);
      expect(JSON.stringify(response.body)).not.toMatch(/cost(?!a)|margin|margen|pmp|commission|contract/i);
    }));
});
