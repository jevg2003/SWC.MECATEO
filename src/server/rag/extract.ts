import { constants, inflateSync } from "node:zlib";

/** Decompressed bytes of all the streams of one PDF. */
const MAX_INFLATED_BYTES = 40 * 1024 * 1024;
const MAX_PAGES = 200;
export const MAX_TEXT_CHARS = 500_000;
const CHUNK_CHARS = 900;
const OVERLAP_CHARS = 150;

/** The file itself is the problem: retrying cannot help. The message is shown to the Administrator. */
export class DocumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentError";
  }
}

const TOO_BIG = "El documento es demasiado grande al descomprimirlo.";
const UNSUPPORTED = "Este PDF usa una compresión o un cifrado que no se admite. Expórtelo de nuevo desde su programa.";

/**
 * Rejects decompression bombs before the PDF library sees the file (log L13).
 * shortcut: each stream is bounded, not how often a PDF reuses it; parse in a separate process if untrusted people upload.
 */
export function assertSafePdf(bytes: Buffer): void {
  if (!bytes.subarray(0, 1024).includes("%PDF-")) throw new DocumentError("El archivo no es un PDF válido.");
  const raw = bytes.toString("latin1");
  // PDF names may be written with #xx escapes.
  const names = raw.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  if (/\/(Encrypt|LZWDecode|RunLengthDecode|BrotliDecode)\b/.test(names)) throw new DocumentError(UNSUPPORTED);
  // Only a first-stage Flate can be measured below: indirect filters and a later Flate are refused.
  if (/\/Filter\s*\d+\s+\d+\s+R/.test(names)) throw new DocumentError(UNSUPPORTED);
  for (const [, list] of names.matchAll(/\/Filter\s*\[([^\]]*)\]/g)) {
    const filters = list!.match(/\/\w+|\d+\s+\d+\s+R/g) ?? [];
    if (filters.some((filter, i) => !filter.startsWith("/") || (i > 0 && /^\/(FlateDecode|Fl)$/.test(filter)))) throw new DocumentError(UNSUPPORTED);
  }

  let budget = MAX_INFLATED_BYTES;
  for (const match of raw.matchAll(/stream[\0\t\f ]*\r?\n?/g)) {
    try {
      // Sync flush: a truncated stream still reports what it expands to, as the PDF library would read it.
      budget -= inflateSync(bytes.subarray(match.index + match[0].length), { maxOutputLength: budget + 1, finishFlush: constants.Z_SYNC_FLUSH }).length;
    } catch (error) {
      if ((error as { code?: string }).code === "ERR_BUFFER_TOO_LARGE") throw new DocumentError(TOO_BIG);
      continue; // Not a Flate stream.
    }
    if (budget < 0) throw new DocumentError(TOO_BIG);
  }
}

async function pdfText(bytes: Buffer): Promise<string> {
  assertSafePdf(bytes);
  const { getDocumentProxy } = await import("unpdf");
  // A copy: the library takes ownership of the buffer it receives.
  const pdf = await getDocumentProxy(new Uint8Array(bytes)).catch(() => {
    throw new DocumentError("No se pudo leer el PDF.");
  });
  try {
    if (pdf.numPages > MAX_PAGES) throw new DocumentError(`El PDF tiene más de ${MAX_PAGES} páginas.`);
    let text = "";
    for (let number = 1; number <= pdf.numPages; number++) {
      const content = await (await pdf.getPage(number)).getTextContent();
      for (const item of content.items) if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
      text += "\n\n";
      if (text.length > MAX_TEXT_CHARS) break;
    }
    return text;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

function plainText(bytes: Buffer): string {
  if (bytes.includes(0)) throw new DocumentError("El archivo no es texto.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new DocumentError("El archivo de texto debe estar en UTF-8.");
  }
}

export async function extractText(mime: string, bytes: Buffer): Promise<string> {
  const text = (mime === "application/pdf" ? await pdfText(bytes) : plainText(bytes)).trim();
  // Scanned PDFs have no text layer: without OCR there is nothing to index.
  if (!text) throw new DocumentError("El documento no tiene texto (los PDF escaneados no se pueden leer).");
  if (text.length > MAX_TEXT_CHARS) throw new DocumentError("El documento tiene demasiado texto. Divídalo en partes.");
  return text;
}

/** Overlapping pieces cut at a paragraph, sentence or word, small enough for the 512 tokens of the model. */
export function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_CHARS, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      const cut = ["\n\n", ". ", " "].map((mark) => window.lastIndexOf(mark)).find((at) => at > CHUNK_CHARS / 2);
      if (cut !== undefined) end = start + cut + 1;
    }
    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= text.length) break;
    start = end - OVERLAP_CHARS;
  }
  return chunks;
}
