import Papa from "papaparse";
import readXlsxFile from "read-excel-file/node";
import type { RowNote } from "@/contracts/operations";
import { AppError } from "@/contracts/shared/errors";
import { COLUMNS, NUMERIC_COLUMNS, REQUIRED_COLUMNS, fromCommaDecimal, type Column } from "@/core/operations/import-row";
import { guardXlsx } from "./xlsx-guard";

export interface ImportedRow {
  /** Spreadsheet row number: the header is row 1. */
  row: number;
  /** The cells as a CSV of this template would write them; used by the error file. */
  raw: Record<Column, string>;
  /** The same with decimals written with a point, ready for the row schema. */
  values: Record<Column, string>;
  /** Cells that could not be read. */
  issues: RowNote[];
}

const refuse = (message: string) => new AppError("CONFLICT", message);

/** A numeric xlsx cell, kept apart from a text cell so it can be written with the decimal comma. */
interface NumberCell {
  number: string;
}

/** Excel shows 15 significant digits; more are binary noise. */
const fromExcelNumber = (number: string) => {
  const rounded = String(Number(Number(number).toPrecision(15)));
  return rounded.replace(".", ",");
};

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "object") return fromExcelNumber((cell as NumberCell).number);
  return String(cell).trim();
}

async function readXlsx(bytes: Buffer): Promise<string[][]> {
  const unreadable = () => refuse("No se pudo leer el archivo .xlsx");
  let checked: Buffer;
  try {
    checked = guardXlsx(bytes);
  } catch (error) {
    throw error instanceof AppError ? error : unreadable();
  }
  const sheets = await readXlsxFile(checked, { parseNumber: (number): NumberCell => ({ number }) }).catch(() => {
    throw unreadable();
  });
  const sheet = sheets.find((s) => s.sheet === "operaciones") ?? (sheets.length === 1 ? sheets[0] : undefined);
  if (!sheet) throw refuse("Falta la hoja «operaciones»");
  return sheet.data.map((row) => row.map(cellText));
}

function readCsv(bytes: Buffer): string[][] {
  let content: string;
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw refuse("Guarde el archivo CSV con codificación UTF-8");
  }
  const parsed = Papa.parse<string[]>(content, { delimiter: ";" });
  if (parsed.errors.some((error) => error.type === "Quotes")) throw refuse("El CSV tiene comillas sin cerrar");
  // The leading quote the error file adds against formulas is removed again.
  return parsed.data.map((row) => row.map((cell) => cell.trim().replace(/^'(?=[=+\-@])/, "")));
}

/** Reads a `.xlsx` or `.csv` of the DEC-07 template into rows of text, refusing the file as a whole when it is not one. */
export async function readImportFile(file: File, limits: { maxRows: number }): Promise<ImportedRow[]> {
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension !== "xlsx" && extension !== "csv") throw refuse("El archivo debe ser .xlsx o .csv");
  const bytes = Buffer.from(await file.arrayBuffer());
  const [header = [], ...body] = extension === "xlsx" ? await readXlsx(bytes) : readCsv(bytes);

  const names = header.map((name) => name.toLowerCase());
  // `motivo` is the extra column of the error file: it can be uploaded again as it is.
  const unknown = names.filter((name) => name && name !== "motivo" && !(COLUMNS as readonly string[]).includes(name));
  if (unknown.length > 0) throw refuse(`Columnas desconocidas: ${unknown.join(", ")}`);
  const missing = REQUIRED_COLUMNS.filter((column) => !names.includes(column));
  if (missing.length > 0) throw refuse(`Faltan columnas: ${missing.join(", ")}`);

  const filled = body.map((cells, index) => ({ cells, row: index + 2 })).filter(({ cells }) => cells.some((cell) => cell !== ""));
  if (filled.length > limits.maxRows) throw refuse(`El archivo supera ${limits.maxRows.toLocaleString("es-CO")} filas`);

  return filled.map(({ cells, row }) => {
    const raw = Object.fromEntries(COLUMNS.map((column) => [column, cells[names.indexOf(column)] ?? ""])) as Record<Column, string>;
    const values = { ...raw };
    const issues: RowNote[] = [];
    for (const column of NUMERIC_COLUMNS) {
      if (!raw[column]) continue;
      const value = fromCommaDecimal(raw[column]);
      if (value === null) issues.push({ column, reason: "Use coma decimal, por ejemplo 1.234,5" });
      values[column] = value ?? "";
    }
    return { row, raw, values, issues };
  });
}
