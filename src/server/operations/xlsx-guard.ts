import { strFromU8, unzipSync, zipSync } from "fflate";
import { AppError } from "@/contracts/shared/errors";

/** A 5 000 row template is far below these; they bound the memory the reader can use. */
const MAX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024;
const MAX_ROW = 20_000;
const MAX_COLUMN = 50;

// Quoted attribute values may contain ">", so the tag is matched quote by quote.
const SHEET_TAG = /<(?:[\w.-]+:)?(c|row|dimension)(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ADDRESS_ATTRIBUTE = /\s(?:r|ref)\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const CELL_ADDRESS = /^([A-Z]{0,3})(\d{1,7})$/;

const tooBig = () => new AppError("CONFLICT", "El archivo .xlsx es demasiado grande al descomprimirlo");
const outOfRange = () => new AppError("CONFLICT", "El archivo .xlsx tiene celdas fuera del rango de la plantilla");

const columnNumber = (letters: string) => [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);

function checkAddresses(xml: string): void {
  for (const [, tag, attributes = ""] of xml.matchAll(SHEET_TAG)) {
    const match = ADDRESS_ATTRIBUTE.exec(attributes);
    const value = match?.[1] ?? match?.[2];
    if (value === undefined) {
      // A cell without an address would be placed by position, which nothing here bounds.
      if (tag === "c" && xml.includes("sheetData")) throw outOfRange();
      continue;
    }
    for (const address of value.split(":")) {
      const parts = CELL_ADDRESS.exec(address);
      if (!parts || columnNumber(parts[1] ?? "") > MAX_COLUMN || Number(parts[2]) > MAX_ROW) throw outOfRange();
    }
  }
}

/**
 * The xlsx reader builds a dense grid up to the farthest cell, so a tiny file can exhaust memory.
 * Returns a rebuilt archive holding only what was checked here, so the reader sees nothing else.
 */
export function guardXlsx(bytes: Buffer): Buffer {
  let declared = 0;
  const files = unzipSync(bytes, {
    filter: (file) => {
      declared += file.originalSize;
      if (declared > MAX_UNCOMPRESSED_BYTES) throw tooBig();
      return true;
    },
  });
  for (const [name, content] of Object.entries(files)) {
    if (/\.(xml|rels)$/i.test(name)) checkAddresses(strFromU8(content));
  }
  return Buffer.from(zipSync(files, { level: 0 }));
}
