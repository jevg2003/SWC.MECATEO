import { describe, expect, it } from "vitest";
import { CoffeeUnitConverter, UnitError } from "../catalog/converter";
import { SEED_YIELD_ROWS } from "../catalog/yield-table";
import { bandLow, toBand, trafficLight } from "./band";
import { costStructureSchema } from "./cost-structure";
import { DEFAULT_COST_STRUCTURE } from "./default-cost-structure";
import { computeMaxPayablePrice, type PriceInput } from "./pmp";
import { saleContractSchema } from "./sale-contract";

const base = { name: "c", coffeeType: "pergamino_seco", pasillaOwnPriceCopKg: null, active: true, isReference: false };
const intl = (differential: string) =>
  saleContractSchema.parse({ ...base, pasilla: "FNC_PRICE", formula: { variant: "INTL_EXCHANGE_PLUS_DIFF", differential, reference: "FOB", kc: { source: "CLOSE_OF_DAY" }, trm: { source: "OF_DAY" } } });
const national = saleContractSchema.parse({ ...base, pasilla: "ZERO", formula: { variant: "NAT_FNC_DAY", adjustment: { mode: "COP_CARGA", value: "0" } } });
const fixed = saleContractSchema.parse({ ...base, pasilla: "ZERO", formula: { variant: "NAT_FIXED_PRICE", fixedPrice: "2000000" } });

const BOTH = ["INTERNATIONAL", "NATIONAL"] as const;
const usc = (value: string) => ({ concept: "OTHER" as const, appliesTo: [...BOTH], cost: { mode: "FIXED" as const, value, unit: "USC_LB_EXC" as const } });
const commission = (value: string) => ({ concept: "COMMISSION" as const, appliesTo: [...BOTH], cost: { mode: "PCT" as const, value } });
const costs = (fixedUsc: string | null, commissionPct: string, marginPct: string | null) =>
  costStructureSchema.parse({ concepts: [...(fixedUsc ? [usc(fixedUsc)] : []), commission(commissionPct)], marginPct });

const market = { fncFr94: "2130000", kc: "268.20", trm: "3497", pasillaPrice: "12000" };
const price = (over: Partial<PriceInput>): ReturnType<typeof computeMaxPayablePrice> =>
  computeMaxPayablePrice({ contract: intl("0"), costs: costs("27.3", "0", "0"), fr: 94, market, yieldRows: SEED_YIELD_ROWS, ...over });
const ok = (over: Partial<PriceInput>) => {
  const result = price(over);
  if (result.status === "MISSING_INPUT") throw new Error(result.missing.join());
  return result;
};

describe("plan table 5.4 (F4-1)", () => {
  it("06 §5: 1.826.726 with pasilla", () => {
    const r = ok({});
    expect(r.status).toBe("OK");
    expect(r.pmp).toBe("1826726");
    expect(Number(r.pmpExact).toFixed(2)).toBe("1826726.45");
  });

  it("11 internacional: 1.920.819", () => {
    const r = ok({ contract: intl("26.3"), costs: costs("22.0", "1", "5") });
    expect(r).toMatchObject({ status: "OK", grossIncome: "2211384", fixedCosts: "157882", pctCosts: "22114", margin: "110569", pmp: "1920819", pmpCopKg: "15366.6" });
    expect(Number(r.pmpExact).toFixed(2)).toBe("1920819.18");
  });

  it("11 nacional: 1.987.847", () => {
    const r = ok({ contract: national, costs: costs("2", "1", "5") });
    expect(r).toMatchObject({ fixedCosts: "14353", pmp: "1987847" });
    expect(Number(r.pmpExact).toFixed(2)).toBe("1987847.10");
  });

  it("precio fijo: 1.880.000", () => {
    expect(ok({ contract: fixed, costs: costs(null, "1", "5"), market: {} }).pmp).toBe("1880000");
  });

  it("no viable: costs above income", () => {
    expect(ok({ costs: costs("500", "1", "5") }).status).toBe("NOT_VIABLE");
  });

  it("incompleto: null margin or commission", () => {
    expect(ok({ costs: costs("22.0", "1", null) }).status).toBe("INCOMPLETE_STRUCTURE");
    expect(ok({ costs: costStructureSchema.parse({ concepts: [usc("22")], marginPct: "5" }) }).status).toBe("INCOMPLETE_STRUCTURE");
    expect(ok({ costs: DEFAULT_COST_STRUCTURE }).status).toBe("INCOMPLETE_STRUCTURE");
  });

  it("falta TRM: MISSING_INPUT", () => {
    expect(price({ market: { ...market, trm: undefined } })).toEqual({ status: "MISSING_INPUT", missing: ["trm"] });
  });

  it("conversión y unidades", () => {
    const converter = new CoffeeUnitConverter();
    expect(converter.excelsoKg("1000", "94").toFixed(2)).toBe("744.68");
    expect(converter.toKg("1", "carga_125", "pergamino_seco").toString()).toBe("125");
    expect(converter.toKg("1", "arroba_12_5", "pergamino_seco").toString()).toBe("12.5");
    expect(converter.fromKg("1", "lb", "pergamino_seco").toFixed(5)).toBe("2.20462");
    expect(converter.toKg("1", "saco_70_exc", "excelso").toString()).toBe("70");
    expect(() => converter.toKg("1", "saco_70_exc", "pergamino_seco")).toThrow(UnitError);
  });

  it("banda: 1.900.000–1.950.000 and the three lights", () => {
    const low = bandLow("1920819.18", 50_000);
    expect(low).toBe(1_900_000);
    expect(toBand(low, 50_000)).toEqual({ lowCopCarga: 1_900_000, highCopCarga: 1_950_000, lowCopKg: 15_200, highCopKg: 15_600 });
    expect(["1840000", "1880000", "1910000"].map((p) => trafficLight(p, low, 50_000))).toEqual(["GREEN", "YELLOW", "RED"]);
    // Edges: the cuts are grid points, never the exact PMP.
    expect(["1850000", "1850000.01", "1900000", "1900000.01"].map((p) => trafficLight(p, low, 50_000))).toEqual(["GREEN", "YELLOW", "YELLOW", "RED"]);
  });
});

describe("pricing rules", () => {
  it("derives FNC at another FR from the table (DEC-23): FR 88 = 2.196.077", () => {
    const r = ok({ contract: national, costs: costs(null, "0", "0"), fr: 88 });
    expect(r.pmp).toBe("2196077");
  });

  it("never invents a yield row: missing inside 88–100, no pasilla and flagged outside", () => {
    expect(price({ fr: 92 })).toEqual({ status: "MISSING_INPUT", missing: ["yieldRow"] });
    expect(ok({ fr: 104 })).toMatchObject({ yieldRowMissing: true, pasillaIncome: "0" });
  });

  it("filters FOB-only concepts out of a FOT contract", () => {
    const structure = costStructureSchema.parse({ concepts: [{ ...usc("3"), onlyIfReference: "FOB" }, commission("0")], marginPct: "0" });
    const fot = saleContractSchema.parse({ ...intl("0"), formula: { ...intl("0").formula, reference: "FOT" } });
    expect(ok({ contract: fot, costs: structure }).fixedCosts).toBe("0");
    expect(ok({ costs: structure }).fixedCosts).not.toBe("0");
  });

  it("rejects pasilla counted twice (DEC-24) and OWN_PRICE without a price", () => {
    expect(saleContractSchema.safeParse({ ...national, pasilla: "FNC_PRICE" }).error?.issues[0]?.path).toEqual(["pasilla"]);
    expect(saleContractSchema.safeParse({ ...national, pasilla: "OWN_PRICE" }).error?.issues[0]?.path).toEqual(["pasillaOwnPriceCopKg"]);
  });
});

describe("contract with its own cost structure (R-16, R-18)", () => {
  const company = costs("22.0", "1", "5");
  const own = costStructureSchema.parse({
    concepts: [usc("22.0"), { concept: "CERTIFICATION", appliesTo: [...BOTH], cost: { mode: "FIXED", value: "10000", unit: "COP_CARGA" } }, commission("1")],
    marginPct: "5",
  });
  const withCosts = (value: typeof own | null) => saleContractSchema.parse({ ...intl("26.3"), counterparty: "Aliado", costs: value });

  it("keeps table 5.4 without an own structure", () => {
    expect(ok({ contract: withCosts(null), costs: company }).pmp).toBe("1920819");
  });

  it("uses the own structure instead of the company one, certification included", () => {
    const result = ok({ contract: withCosts(own), costs: company });
    expect(result.pmp).toBe("1910819");
    expect(result.concepts).toContainEqual({ concept: "CERTIFICATION", amount: "10000" });
  });

  it("judges completeness on the own structure", () => {
    expect(ok({ contract: withCosts(own), costs: DEFAULT_COST_STRUCTURE }).status).toBe("OK");
  });
});
