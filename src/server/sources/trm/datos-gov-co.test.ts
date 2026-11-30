import { describe, expect, it } from "vitest";
import { parseTrmRows } from "./datos-gov-co";

describe("datos.gov.co 32sa-8pi3 parser", () => {
  it("maps floating timestamps to Bogota dates and keeps the decimal text", () => {
    const { rates, rejected } = parseTrmRows([
      { valor: "3498.46", unidad: "COP", vigenciadesde: "2026-11-28T00:00:00.000", vigenciahasta: "2026-11-30T00:00:00.000", extra: 1 },
      { valor: "no", vigenciadesde: "2026-11-27T00:00:00.000" },
      "basura",
    ]);
    expect(rates).toEqual([{ validFrom: "2026-11-28", validTo: "2026-11-30", value: "3498.46" }]);
    expect(rejected).toBe(2);
  });

  it("rejects a non-array payload", () => {
    expect(parseTrmRows({ error: true })).toEqual({ rates: [], rejected: 1 });
  });
});
