import { describe, expect, it } from "vitest";
import { CoffeeUnitConverter } from "./converter";
import { positiveDecimal, unitSchema } from "./units";
import { frSchema, yieldRowSchema, SEED_YIELD_ROWS } from "./yield-table";

const converter = new CoffeeUnitConverter();

describe("CoffeeUnitConverter", () => {
  it("1.000 kg pergamino at FR 94 = 744,68 kg excelso", () => {
    expect(converter.excelsoKg("1000", "94").toFixed(2)).toBe("744.68");
  });

  it("converts carga and arroba both ways", () => {
    expect(converter.toKg("2", "carga_125", "pergamino_seco").toString()).toBe("250");
    expect(converter.fromKg("250", "carga_125", "pergamino_seco").toString()).toBe("2");
    expect(converter.toKg("3", "arroba_12_5", "pergamino_seco").toString()).toBe("37.5");
    expect(converter.fromKg("37.5", "arroba_12_5", "pergamino_seco").toString()).toBe("3");
    expect(converter.fromKg("1", "lb", "excelso").toFixed(5)).toBe("2.20462");
  });

  it("accepts the 70 kg sack only for excelso", () => {
    expect(converter.toKg("2", "saco_70_exc", "excelso").toString()).toBe("140");
    expect(() => converter.toKg("2", "saco_70_exc", "pergamino_seco")).toThrow("solo aplica a excelso");
  });

  it("takes pasilla from the table, rounding the FR half up, and 0 outside it", () => {
    const exact = converter.pasillaKg("125", "94", SEED_YIELD_ROWS);
    expect([exact.kg.toString(), exact.rowFr, exact.inTable]).toEqual(["8.16", 94, true]);
    expect(converter.pasillaKg("125", "93.5", SEED_YIELD_ROWS).rowFr).toBe(94);
    const outside = converter.pasillaKg("125", "105", SEED_YIELD_ROWS);
    expect([outside.kg.toString(), outside.inTable]).toEqual(["0", false]);
  });

  it.each(["0", "0.00", "-1", "", "abc"])("rejects factor %j with a message", (value) => {
    for (const schema of [positiveDecimal, frSchema]) {
      const result = schema.safeParse(value);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBeTruthy();
    }
    expect(unitSchema.safeParse({ code: "x", name: "X", kgPerUnit: value, onlyCoffeeType: null, active: true }).success).toBe(false);
    expect(yieldRowSchema.safeParse({ fr: 94, kgExcelso: value, kgPasilla: "1" }).success).toBe(false);
  });

  it("rejects excelso kg that are not 8750 / FR", () => {
    expect(yieldRowSchema.safeParse({ fr: 94, kgExcelso: "90", kgPasilla: "8" }).error?.issues[0]?.message).toBe("Los kg de excelso deben ser 8750 / FR");
  });
});
