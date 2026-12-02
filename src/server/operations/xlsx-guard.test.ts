import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { readImportFile } from "./import-file";

const template = readFileSync("public/plantillas/operaciones-v1.xlsx");
const SHEET = "xl/worksheets/sheet1.xml";

/** The template with extra XML injected at the end of the first sheet's data. */
function xlsxWith(extra: string): File {
  const files = unzipSync(template);
  const xml = strFromU8(files[SHEET] as Uint8Array).replace(/<sheetData\s*\/>/, "<sheetData></sheetData>").replace("</sheetData>", `${extra}</sheetData>`);
  return new File([zipSync({ ...files, [SHEET]: strToU8(xml) }) as BlobPart], "ops.xlsx");
}

const read = (file: File) => readImportFile(file, { maxRows: 5000 });

describe("xlsx guard", () => {
  it("still reads the untouched template", async () => {
    await expect(read(new File([template], "ops.xlsx"))).resolves.toEqual([]);
  });

  // XFD500 is small enough to parse if the guard is missing, so a regression fails instead of crashing the runner.
  it.each([
    ['<row r="500"><c r="XFD500"><v>1</v></c></row>'],
    ['<row r="1048576"><c r="A1048576"><v>1</v></c></row>'],
    ['<row r="500"><c s=">" r="XFD500"><v>1</v></c></row>'],
    ['<row r="500"><c r="&#88;FD500"><v>1</v></c></row>'],
  ])("refuses a sheet that reaches far outside the template: %s", async (extra) => {
    await expect(read(xlsxWith(extra))).rejects.toThrow("celdas fuera del rango");
  });

  it("refuses a file that expands beyond the uncompressed limit", async () => {
    await expect(read(xlsxWith(`<!--${" ".repeat(25 * 1024 * 1024)}-->`))).rejects.toThrow("demasiado grande");
  });
});
