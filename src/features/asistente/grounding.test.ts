import { describe, expect, it } from "vitest";
import { checkGrounding, figuresOf, parseNumber } from "./grounding";

describe("parseNumber", () => {
  it.each([
    ["2.150.000", 2150000, 0],
    ["3.912,40", 3912.4, 2],
    ["312,50", 312.5, 2],
    ["3163.76", 3163.76, 2],
    ["$2.140.000", 2140000, 0],
    ["0,5 %", 0.5, 1],
  ])("reads %s", (token, value, decimals) => {
    expect(parseNumber(token)).toEqual({ value, decimals });
  });
});

describe("figuresOf", () => {
  it("keeps money, percentages, decimals and numbers of 100 or more", () => {
    const raws = figuresOf("El FNC es $2.150.000 por carga, subió 0,5 % y la TRM cerró en 3.912,40; hubo 250 operaciones.").map((f) => f.raw);
    expect(raws).toEqual(["$2.150.000", "0,5 %", "3.912,40", "250"]);
  });

  it("ignores years, dates, list numbers, small counts and numbers inside links", () => {
    const text = "1. Alerta a 7 días del 2026-12-01 (01/12/2026), en 2026. Ver [nota 12345](https://x.co/a/99999) y https://y.co/777777";
    expect(figuresOf(text)).toEqual([]);
  });
});

describe("checkGrounding", () => {
  const tool = JSON.stringify({ status: "ok", data: { indicators: [{ id: "FNC_FR94", value: "2150000.00" }, { id: "TRM", value: "3912.40" }, { id: "KC", value: "312.5" }] } });

  it("passes figures that a tool result contains, in any es-CO notation", () => {
    const result = checkGrounding("FNC: $2.150.000. TRM: 3.912,40. Cierre C: 312,5 USc/lb.", [tool]);
    expect(result).toEqual({ checked: 3, ungrounded: [] });
  });

  it("flags a figure no tool result has", () => {
    const result = checkGrounding("La bolsa cerró en 318,75 USc/lb y el FNC en $2.150.000.", [tool]);
    expect(result.ungrounded).toEqual(["318,75"]);
  });

  it("flags every figure when no tool was consulted", () => {
    expect(checkGrounding("El precio hoy es $2.300.000.", []).ungrounded).toEqual(["$2.300.000"]);
  });

  it("accepts a figure rounded to the decimals it shows, and a scaled one within 0,6 %", () => {
    expect(checkGrounding("TRM: 3.912 y el FNC ronda los 2,15 millones.", [tool]).ungrounded).toEqual([]);
    expect(checkGrounding("El FNC ronda los 2,5 millones.", [tool]).ungrounded).toEqual(["2,5 millones"]);
  });

  it("reads a three-decimal JSON value as a decimal as well as a thousands number", () => {
    const json = JSON.stringify({ data: { rate: "0.125", trm: 3.912 } });
    expect(checkGrounding("La tasa es 0,125 y la TRM 3,912.", [json]).ungrounded).toEqual([]);
  });

  it("counts what the person wrote or attached as evidence", () => {
    expect(checkGrounding("Su contrato fija 26,5 USc/lb.", ["Diferencial pactado: 26,5 USc/lb"]).ungrounded).toEqual([]);
  });

  it("does not take a number out of a link as evidence", () => {
    expect(checkGrounding("Costó 99.500.", ["Ver https://x.co/p/99500"]).ungrounded).toEqual(["99.500"]);
  });
});
