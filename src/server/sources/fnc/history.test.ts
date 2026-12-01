import { describe, expect, it } from "vitest";
import { pointsFromRows } from "./history";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("pointsFromRows", () => {
  it("keeps a row with a date in column B and a price in column C", () => {
    const rows = [
      [null, "Fecha", "Precio Interno ($/125 Kg)"],
      [null, day("2003-01-02"), 277000],
      [null, day("2026-11-29"), 2175000.4],
    ];
    expect(pointsFromRows(rows)).toEqual([
      { date: "2003-01-02", value: "277000" },
      { date: "2026-11-29", value: "2175000" },
    ]);
  });

  it("skips titles, empty prices, implausible prices and a repeated day", () => {
    const rows = [
      [null, null, "Precio Interno del Café Colombiano - Diario"],
      [null, day("2020-01-01"), null],
      [null, day("2020-01-02"), 12],
      [null, day("2020-01-03"), 999_999_999],
      [null, day("2020-01-04"), "1.000.000"],
      [null, day("2020-01-05"), 1_000_000],
      [null, day("2020-01-05"), 1_100_000],
    ];
    expect(pointsFromRows(rows)).toEqual([{ date: "2020-01-05", value: "1000000" }]);
  });
});

import { strToU8, zipSync } from "fflate";
import { readDailySheet } from "./history";

/** A tiny workbook with the layout of the FNC file: a second sheet named like the real one, dates as serial numbers. */
function workbook(sheetName = "1. Precio Interno Diario") {
  const files = {
    "xl/workbook.xml": strToU8(`<workbook><sheets><sheet name="Indice" sheetId="1" r:id="rId1"/><sheet name="${sheetName}" sheetId="2" r:id="rId2"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="x" Target="worksheets/sheet2.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData><row r="1"><c r="B1"><v>1</v></c><c r="C1"><v>999999</v></c></row></sheetData></worksheet>`),
    // 37623 is 2003-01-02. Row 6 is the header (text), row 9 has no price, and column XFD is declared but empty.
    "xl/worksheets/sheet2.xml": strToU8(
      `<worksheet><dimension ref="A1:XFD9"/><sheetData>
        <row r="6"><c r="B6" t="s"><v>0</v></c><c r="C6" t="s"><v>1</v></c></row>
        <row r="7"><c r="B7" s="3"><v>37623</v></c><c r="C7"><v>277000</v></c></row>
        <row r="8"><c r="B8" s="3"><v>37624</v></c><c r="C8"><f>1+1</f><v>280875</v></c></row>
        <row r="9"><c r="B9" s="3"><v>37625</v></c><c r="C9"/></row>
      </sheetData></worksheet>`,
    ),
  };
  return Buffer.from(zipSync(files));
}

describe("readDailySheet", () => {
  it("reads the date and the price of the daily sheet, ignoring the header, the empty price and the other sheets", () => {
    expect(pointsFromRows(readDailySheet(workbook()))).toEqual([
      { date: "2003-01-02", value: "277000" },
      { date: "2003-01-03", value: "280875" },
    ]);
  });

  it("refuses a workbook that no longer has the sheet", () => {
    expect(() => readDailySheet(workbook("Precio diario"))).toThrow("no tiene la hoja");
  });

  it("refuses something that is not a workbook", () => {
    expect(() => readDailySheet(Buffer.from("no es un xlsx"))).toThrow();
  });
});
