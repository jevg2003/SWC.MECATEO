import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { PgBoss } from "pg-boss";
import type { CompanyId } from "@/contracts/shared/company";
import type { TxContext } from "../../db/client";
import { previousQuote, lockQuote, saveQuoteVersion, type Indicator } from "../../db/quote-repository";
import { auditLog, quote, rawCapture } from "../../db/schema";
import { enqueueSnapshot } from "../../market/enqueue-snapshot";
import { extractText } from "../../rag/extract";
import { readSetting } from "../../settings/settings";
import { parseFncSheet, type FncSheet } from "./parse-fnc";

/** The path carries the upload month and may move (07 a.1): a 404 fails the job and the manual form stays. */
const SHEET_URL = "https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf";
const MAX_BYTES = 5 * 1024 * 1024;

/** One request, identified, to the FNC host only. */
export async function downloadSheet(): Promise<Buffer> {
  const response = await fetch(SHEET_URL, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "SmartWorkCore/1.0" } });
  if (!response.ok) throw new Error(`FNC answered ${response.status}`);
  if (new URL(response.url).hostname !== "federaciondecafeteros.org") throw new Error("FNC redirected to another host");
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("FNC sheet too large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("FNC sheet too large");
  return bytes;
}

const LINES: { indicator: Indicator; field: Exclude<keyof FncSheet, "valueDate">; unit: string }[] = [
  { indicator: "FNC_FR94", field: "fncFr94", unit: "COP/carga" },
  { indicator: "KC_CLOSE", field: "kcClose", unit: "USc/lb" },
  { indicator: "FNC_PASILLA", field: "pasilla", unit: "COP/kg" },
];

export type FncCapture = { status: "off" } | { status: "saved"; valueDate: string; created: number };

/**
 * Off unless `market.sources` says pdf_auto, which its schema only accepts with the written authorization (DEC-06).
 * A failure writes nothing, so the last valid quote stays and ages into "desactualizado".
 * shortcut: downloads inside the transaction; one run a day.
 */
export async function captureFnc(tx: TxContext, boss: Pick<PgBoss, "send">, companyId: CompanyId, download = downloadSheet): Promise<FncCapture> {
  // A global setting: any company reads the same value.
  const settings = await readSetting(tx.db, companyId, "market.sources");
  if (settings.mode !== "pdf_auto") return { status: "off" };

  const bytes = await download();
  const sheet = parseFncSheet(await extractText("application/pdf", bytes));
  for (const line of LINES) {
    const previous = await previousQuote(tx.db, line.indicator, sheet.valueDate);
    if (!previous) continue;
    const change = Math.abs((Number(sheet[line.field]) - Number(previous.value)) / Number(previous.value)) * 100;
    // Nobody is there to confirm a jump, which may also be a misread: a person loads it instead.
    if (change > settings.variationWarningPct) throw new Error(`${line.indicator} varía más de ${settings.variationWarningPct} %: cargue el dato a mano`);
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  await tx.db.insert(rawCapture).values({ source: "fnc_pdf", valueDate: sheet.valueDate, bytes, sha256 }).onConflictDoNothing();
  const [capture] = await tx.db.select({ id: rawCapture.id }).from(rawCapture).where(and(eq(rawCapture.source, "fnc_pdf"), eq(rawCapture.sha256, sha256)));

  const versions = [];
  for (const line of LINES) {
    // A value a person loaded wins: the manual form is the correction path. Locked first, or a save in between is missed.
    await lockQuote(tx.db, line.indicator, sheet.valueDate);
    const [manual] = await tx.db
      .select({ id: quote.id })
      .from(quote)
      .where(and(eq(quote.indicator, line.indicator), eq(quote.valueDate, sheet.valueDate), eq(quote.source, "manual")))
      .limit(1);
    if (manual) continue;
    const saved = await saveQuoteVersion(tx.db, {
      indicator: line.indicator,
      valueDate: sheet.valueDate,
      value: sheet[line.field],
      unit: line.unit,
      source: "pdf_auto",
      rawCaptureId: capture!.id,
    });
    versions.push({ indicator: line.indicator, version: saved.quote.version, created: saved.created });
  }

  const created = versions.filter((v) => v.created).length;
  if (created > 0) {
    await tx.db.insert(auditLog).values({ actor: "system:fnc", action: "quote.capture_fnc", entity: `quote:${sheet.valueDate}`, after: versions });
    await enqueueSnapshot(tx, boss, sheet.valueDate, versions);
  }
  return { status: "saved", valueDate: sheet.valueDate, created };
}
