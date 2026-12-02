import { strFromU8, unzipSync } from "fflate";
import type { Db } from "../../db/client";
import { quote } from "../../db/schema";
import { currentLink, fetchFncBytes } from "./links";

const SHEET_NAME = "1. Precio Interno Diario";
/** The workbook's address when the statistics page cannot be read. The month in the name changes. */
const LAST_KNOWN_WORKBOOK_URL = "https://federaciondecafeteros.org/wp-content/uploads/2026/09/Precios-area-y-produccion-de-cafe-Noviembre-2026-1.xlsx";
const CHUNK = 1000;
/** Plausible COP per carga: a cell outside it is a misread, not a price. */
const MIN_PRICE = 50_000;
const MAX_PRICE = 20_000_000;
/** The real sheet has more than 8 700 days; far fewer means the workbook changed shape. */
const MIN_DAYS = 1000;
const MAX_UNCOMPRESSED_BYTES = 40 * 1024 * 1024;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

export interface HistoryPoint {
  date: string;
  value: string;
}

/** Column B holds the date and column C the price per 125 kg. Rows that are not both, or are implausible, or repeat a day, are skipped. */
export function pointsFromRows(rows: readonly (readonly unknown[])[]): HistoryPoint[] {
  const seen = new Set<string>();
  const points: HistoryPoint[] = [];
  for (const row of rows) {
    const [, date, price] = row;
    if (!(date instanceof Date) || typeof price !== "number" || !Number.isFinite(price)) continue;
    if (price < MIN_PRICE || price > MAX_PRICE) continue;
    const day = date.toISOString().slice(0, 10);
    if (seen.has(day)) continue;
    seen.add(day);
    points.push({ date: day, value: String(Math.round(price)) });
  }
  return points;
}

const unescapeXml = (text: string) => text.replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const tagsOf = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}\\s[^>]*>`, "g"))].map((match) => match[0]);

/** Only the named parts of the archive are unpacked, and never more than the limit: a small file cannot grow without bound. */
function unzipParts(bytes: Buffer, wanted: (name: string) => boolean): Record<string, Uint8Array> {
  let declared = 0;
  return unzipSync(bytes, {
    filter: (file) => {
      if (!wanted(file.name)) return false;
      declared += file.originalSize;
      if (declared > MAX_UNCOMPRESSED_BYTES) throw new Error("El libro de la FNC es demasiado grande");
      return true;
    },
  });
}

/**
 * Reads the two columns it needs straight from the sheet's XML. The workbook has sheets that declare columns up to
 * XFD, which a general reader would expand into a grid; this one only keeps the cells of B and C.
 */
export function readDailySheet(bytes: Buffer): unknown[][] {
  const core = unzipParts(bytes, (name) => name === "xl/workbook.xml" || name === "xl/_rels/workbook.xml.rels");
  const workbook = core["xl/workbook.xml"] && strFromU8(core["xl/workbook.xml"]);
  const rels = core["xl/_rels/workbook.xml.rels"] && strFromU8(core["xl/_rels/workbook.xml.rels"]);
  if (!workbook || !rels) throw new Error("El libro de la FNC no se puede leer");
  const sheetTag = tagsOf(workbook, "sheet").find((tag) => unescapeXml(attribute(tag, "name") ?? "") === SHEET_NAME);
  const relId = sheetTag && attribute(sheetTag, "r:id");
  if (!relId) throw new Error(`El libro de la FNC no tiene la hoja «${SHEET_NAME}»`);
  const target = attribute(tagsOf(rels, "Relationship").find((tag) => attribute(tag, "Id") === relId) ?? "", "Target");
  if (!target) throw new Error("El libro de la FNC no se puede leer");
  const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
  const sheetXml = unzipParts(bytes, (name) => name === path)[path];
  if (!sheetXml) throw new Error("El libro de la FNC no se puede leer");

  const cells = new Map<number, { b?: number; c?: number }>();
  for (const cell of strFromU8(sheetXml).matchAll(/<c\s([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
    const address = /(?:^|\s)r="([A-Z]+)(\d+)"/.exec(cell[1]!);
    if (!address || (address[1] !== "B" && address[1] !== "C")) continue;
    // Text, boolean and error cells are not numbers.
    if (/(?:^|\s)t="(?:s|str|inlineStr|b|e)"/.test(cell[1]!)) continue;
    const raw = /<v>([^<]*)<\/v>/.exec(cell[2] ?? "")?.[1];
    const value = raw === undefined ? Number.NaN : Number(raw);
    if (!Number.isFinite(value)) continue;
    const row = Number(address[2]);
    cells.set(row, { ...cells.get(row), [address[1] === "B" ? "b" : "c"]: value });
  }
  return [...cells.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, { b, c }]) => [null, b === undefined ? null : new Date(EXCEL_EPOCH + Math.round(b) * DAY_MS), c ?? null]);
}

/** The daily internal price of the workbook, or an error when it no longer has the expected sheet or size. */
export async function parseHistory(bytes: Buffer): Promise<HistoryPoint[]> {
  const points = pointsFromRows(readDailySheet(bytes));
  if (points.length < MIN_DAYS) throw new Error("El libro de la FNC no trae el historial esperado");
  return points;
}

/**
 * Loads the history that is not stored yet. A day that already has a value (a person's, or the daily capture) is
 * left alone: only version 1 of an empty day is written, so running it again adds nothing.
 */
export async function storeHistory(db: Db, points: HistoryPoint[]): Promise<{ read: number; inserted: number }> {
  let inserted = 0;
  for (let at = 0; at < points.length; at += CHUNK) {
    const rows = points.slice(at, at + CHUNK).map(({ date, value }) => ({
      indicator: "FNC_FR94" as const,
      valueDate: date,
      version: 1,
      value,
      unit: "COP/carga",
      source: "fnc_history" as const,
    }));
    const result = await db.insert(quote).values(rows).onConflictDoNothing().returning({ id: quote.id });
    inserted += result.length;
  }
  return { read: points.length, inserted };
}

export async function downloadWorkbook(): Promise<Buffer> {
  return fetchFncBytes(await currentLink(/Precios-area-y-produccion[^"']*\.xlsx$/i, LAST_KNOWN_WORKBOOK_URL));
}

export async function captureHistory(db: Db, download: () => Promise<Buffer> = downloadWorkbook): Promise<{ read: number; inserted: number }> {
  return storeHistory(db, await parseHistory(await download()));
}
