import { spawn } from "node:child_process";
import path from "node:path";

/** Limits of the process that reads one PDF. */
const TIMEOUT_MS = 8_000;
const MAX_RSS_BYTES = 512 * 1024 * 1024;
const MAX_PAGES = 200;
export const MAX_TEXT_CHARS = 500_000;
/** JSON writes a character in 6 bytes at most. */
const MAX_OUTPUT_BYTES = MAX_TEXT_CHARS * 6 + 1024;
const CHUNK_CHARS = 900;
const OVERLAP_CHARS = 150;

/** The file itself is the problem: retrying cannot help. The message is shown to the Administrator. */
export class DocumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentError";
  }
}

const TOO_COSTLY = "El PDF necesita demasiada memoria o tiempo para leerlo. Divídalo o expórtelo de nuevo desde su programa.";
const UNREADABLE = "No se pudo leer el PDF.";

/**
 * Runs scripts/pdf-extract.mjs: a hostile PDF can only exhaust that process, which is killed on time, memory
 * (it watches itself) or output. A plain Error means the process never started working, so the job retries.
 */
function readPdf(bytes: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const script = path.join(/* turbopackIgnore: true */ process.cwd(), "scripts", "pdf-extract.mjs");
    const child = spawn(
      process.execPath,
      ["--max-old-space-size=256", script, String(MAX_RSS_BYTES), String(MAX_PAGES), String(MAX_TEXT_CHARS)],
      // No secrets in the environment of the process that parses untrusted files.
      { env: { NODE_ENV: process.env.NODE_ENV }, stdio: ["pipe", "pipe", "ignore"], timeout: TIMEOUT_MS, killSignal: "SIGKILL", windowsHide: true },
    );
    const parts: Buffer[] = [];
    let size = 0;
    child.stdout.on("data", (part: Buffer) => {
      size += part.length;
      if (size > MAX_OUTPUT_BYTES) child.kill("SIGKILL");
      else parts.push(part);
    });
    // The process may die before reading the whole file.
    child.stdin.on("error", () => {});
    child.stdin.end(bytes);
    child.on("error", reject);
    child.on("close", (code) => {
      const output = Buffer.concat(parts).toString("utf8");
      if (!output.startsWith("ready\n")) return reject(new Error("pdf-extract did not start"));
      if (code !== 0 || size > MAX_OUTPUT_BYTES) return reject(new DocumentError(TOO_COSTLY));
      const result = JSON.parse(output.slice("ready\n".length)) as { text?: string; error?: "pages" | "unreadable" };
      if (result.text !== undefined) return resolve(result.text);
      reject(new DocumentError(result.error === "pages" ? `El PDF tiene más de ${MAX_PAGES} páginas.` : UNREADABLE));
    });
  });
}

let queue: Promise<unknown> = Promise.resolve();

/** One PDF at a time: the memory cap is per process. */
function pdfText(bytes: Buffer): Promise<string> {
  if (!bytes.subarray(0, 1024).includes("%PDF-")) throw new DocumentError("El archivo no es un PDF válido.");
  const text = queue.then(() => readPdf(bytes));
  queue = text.catch(() => {});
  return text;
}

function plainText(bytes: Buffer): string {
  if (bytes.includes(0)) throw new DocumentError("El archivo no es texto.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new DocumentError("El archivo de texto debe estar en UTF-8.");
  }
}

/** `truncate`: a text above the limit is cut instead of refused (a chat attachment, not an indexed document). */
export async function extractText(mime: string, bytes: Buffer, { truncate = false }: { truncate?: boolean } = {}): Promise<string> {
  const text = (mime === "application/pdf" ? await pdfText(bytes) : plainText(bytes)).trim();
  // Scanned PDFs have no text layer: without OCR there is nothing to index.
  if (!text) throw new DocumentError("El documento no tiene texto (los PDF escaneados no se pueden leer).");
  if (text.length > MAX_TEXT_CHARS) {
    if (truncate) return text.slice(0, MAX_TEXT_CHARS);
    throw new DocumentError("El documento tiene demasiado texto. Divídalo en partes.");
  }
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
