import { describe, expect, it } from "vitest";
import { fromCommaDecimal, operationInputSchema } from "./import-row";

const buy = {
  fecha: "2026-11-03",
  tipo_operacion: "COMPRA",
  tipo_cafe: "pergamino_seco",
  cantidad: "10",
  unidad: "CARGA",
  precio_unitario: "2000000",
  moneda: "COP",
  unidad_precio: "CARGA",
  contraparte: "Finca La Palma",
};
const sale = { ...buy, tipo_operacion: "VENTA", tipo_venta: "INTERNACIONAL", bolsa_usc_lb: "250", diferencial_usc_lb: "-5.5", moneda: "USD", unidad_precio: "USC_LB" };

const columnsOf = (input: object) => operationInputSchema.safeParse(input).error?.issues.map((i) => i.path[0]) ?? [];

describe("comma decimal of the import file (DEC-07)", () => {
  it("reads thousands points and the decimal comma", () => {
    expect(["1.234,5", "1234,5", "-5,5", "1.500", "0,125"].map(fromCommaDecimal)).toEqual(["1234.5", "1234.5", "-5.5", "1500", "0.125"]);
  });

  it("refuses a decimal point instead of guessing", () => {
    expect(["1234.5", "1.23,4", "1,2,3", "abc"].map(fromCommaDecimal)).toEqual([null, null, null, null]);
  });
});

describe("operation row schema (DEC-07)", () => {
  it("accepts a purchase and an international sale with a negative differential", () => {
    expect(columnsOf(buy)).toEqual([]);
    expect(columnsOf(sale)).toEqual([]);
  });

  it("names the column of each broken rule", () => {
    expect(columnsOf({ ...buy, fecha: "1999-12-31" })).toEqual(["fecha"]);
    expect(columnsOf({ ...buy, cantidad: "1.0001" })).toEqual(["cantidad"]);
    expect(columnsOf({ ...buy, precio_unitario: "0" })).toEqual(["precio_unitario"]);
    expect(columnsOf({ ...buy, factor_rendimiento: "70" })).toEqual(["factor_rendimiento"]);
    expect(columnsOf({ ...buy, contraparte: " " })).toEqual(["contraparte"]);
    expect(columnsOf({ ...buy, tipo_venta: "NACIONAL" })).toEqual(["tipo_venta"]);
    expect(columnsOf({ ...buy, unidad_precio: "USC_LB" })).toEqual(["moneda"]);
    expect(columnsOf({ ...sale, tipo_venta: "" })).toEqual(["tipo_venta"]);
    expect(columnsOf({ ...sale, bolsa_usc_lb: "", diferencial_usc_lb: "" })).toEqual(["bolsa_usc_lb", "diferencial_usc_lb"]);
  });
});

describe("fromCommaDecimal with a leading zero", () => {
  it.each(["0.500", "019.200", "00.5"])("refuses %s instead of reading its dot as thousands", (text) => {
    expect(fromCommaDecimal(text)).toBeNull();
  });
});
