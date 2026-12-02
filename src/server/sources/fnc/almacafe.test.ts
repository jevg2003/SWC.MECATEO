import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { competitor, competitorPrice } from "../../db/schema";
import { createTestCompany, hasTestDb, useTestDb } from "../../db/test-db";
import { parseAlmacafeBranches, saveAlmacafe } from "./almacafe";

/** The Almacafé table of the real sheet of 2026-12-01, as the PDF reader returns it. */
const REAL_TABLE = `Diciembre 01 / 2026
PRECIOS DE REFERENCIA EN FR 94 PARA ENTREGA EN ALMACAFÉ
PERGAMINO $
SUCURSAL ALMACAFÉ   Carga   Kilo   Arroba
ARMENIA   2,070,500   16,564   207,050
BOGOTÁ   2,069,250   16,554   206,925
BUCARAMANGA   2,068,875   16,551   206,888
BUGA   2,071,250   16,570   207,125
CHINCHINÁ   2,070,375   16,563   207,038
CÚCUTA   2,068,375   16,547   206,838
IBAGUÉ   2,069,625   16,557   206,963
MANIZALES   2,070,375   16,563   207,038
MEDELLÍN   2,069,625   16,557   206,963
NEIVA   2,068,750   16,550   206,875
PAMPLONA   2,068,500   16,548   206,850
PASTO   2,068,500   16,548   206,850
PEREIRA   2,070,375   16,563   207,038
POPAYÁN   2,070,625   16,565   207,063
SANTA MARTA   2,072,125   16,577   207,213
VALLEDUPAR   2,069,750   16,558   206,975
DESCUENTOS POR TAZA
TIPO I Q1   88.000   88.000   88.000   88.000   88.000   88.000   88.000   88.000`;

describe("parseAlmacafeBranches", () => {
  it("reads the 16 branches with the price per carga, in readable city names", () => {
    const branches = parseAlmacafeBranches(REAL_TABLE);
    expect(branches).toHaveLength(16);
    expect(branches[0]).toEqual({ point: "Armenia", price: "2070500" });
    expect(branches.find((b) => b.point === "Santa Marta")).toEqual({ point: "Santa Marta", price: "2072125" });
    expect(branches.find((b) => b.point === "Bogotá")?.price).toBe("2069250");
  });

  it("stops at the cup discounts: their lines are not branches", () => {
    expect(parseAlmacafeBranches(REAL_TABLE).some((b) => /tipo/i.test(b.point))).toBe(false);
  });

  it("returns nothing when the table is missing or too short, so the main capture is never blocked", () => {
    expect(parseAlmacafeBranches("Diciembre 01 / 2026\nPRECIO EXTERNO")).toEqual([]);
    expect(parseAlmacafeBranches("SUCURSAL ALMACAFÉ   Carga   Kilo   Arroba\nARMENIA   2,070,500   16,564   207,050")).toEqual([]);
  });

  it("ignores an implausible price", () => {
    const bad = REAL_TABLE.replace("2,070,500   16,564   207,050", "2,070   16   207");
    expect(parseAlmacafeBranches(bad)).toHaveLength(15);
  });

  it("reads the real downloaded sheet when it is at hand", () => {
    const file = process.env.FNC_SHEET_TEXT;
    if (!file) return;
    expect(parseAlmacafeBranches(readFileSync(file, "utf8")).length).toBeGreaterThanOrEqual(8);
  });
});

describe.skipIf(!hasTestDb)("saveAlmacafe (Postgres)", () => {
  const { rollback } = useTestDb();
  const branches = parseAlmacafeBranches(REAL_TABLE);
  const now = new Date("2099-12-01T20:00:00Z");
  const rows = (db: Parameters<typeof saveAlmacafe>[0], companyId: string) =>
    db.select().from(competitorPrice).where(and(eq(competitorPrice.companyId, companyId as never), eq(competitorPrice.origin, "AUTO")));

  it("creates the competitor, stores one price per city once, and a changed price of the day adds a correction", () =>
    rollback(async (tx) => {
      const company = await createTestCompany(tx.db);
      // Every active company of the database gets the competitor: count per company, not in total.
      const first = await saveAlmacafe(tx.db, "2099-12-01", branches, now);
      expect(first.inserted).toBe(16 * first.companies);
      expect((await rows(tx.db, company)).length).toBe(16);
      expect((await tx.db.select().from(competitor).where(eq(competitor.companyId, company))).map((c) => c.name)).toContain("Almacafé / FNC por ciudad");

      expect((await saveAlmacafe(tx.db, "2099-12-01", branches, now)).inserted).toBe(0);
      const changed = branches.map((b) => (b.point === "Armenia" ? { ...b, price: "2080000" } : b));
      const correction = await saveAlmacafe(tx.db, "2099-12-01", changed, now);
      expect(correction.inserted).toBe(correction.companies);
    }));

  it("does not store a future date nor an empty table", () =>
    rollback(async (tx) => {
      await createTestCompany(tx.db);
      expect((await saveAlmacafe(tx.db, "2100-01-01", branches, now)).inserted).toBe(0);
      expect((await saveAlmacafe(tx.db, "2099-12-01", [], now)).inserted).toBe(0);
    }));
});
