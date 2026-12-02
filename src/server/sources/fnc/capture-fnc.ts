import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { PgBoss } from "pg-boss";
import type { CompanyId } from "@/contracts/shared/company";
import type { TxContext } from "../../db/client";
import { previousQuote, lockQuote, saveQuoteVersion, type Indicator } from "../../db/quote-repository";
import { auditLog, quote, rawCapture } from "../../db/schema";
import { enqueueSnapshot } from "../../market/enqueue-snapshot";
import { extractText } from "../../rag/extract";
import { readSetting } from "../../settings/settings";
import { parseAlmacafeBranches, saveAlmacafe } from "./almacafe";
import { currentLink, fetchFncBytes } from "./links";
import { parseFncSheet, type FncSheet } from "./parse-fnc";

/** The sheet's address when the statistics page cannot be read. Normally it is read from that page, since the folder is a month. */
const LAST_KNOWN_SHEET_URL = "https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf";

/** The daily sheet: its link is read from the FNC page, then one identified request goes to the FNC host only. */
export async function downloadSheet(): Promise<Buffer> {
  return fetchFncBytes(await currentLink(/precio_cafe[^"']*\.pdf$/i, LAST_KNOWN_SHEET_URL));
}

const LINES: { indicator: Indicator; field: Exclude<keyof FncSheet, "valueDate">; unit: string }[] = [
  { indicator: "FNC_FR94", field: "fncFr94", unit: "COP/carga" },
  { indicator: "KC_CLOSE", field: "kcClose", unit: "USc/lb" },
  { indicator: "FNC_PASILLA", field: "pasilla", unit: "COP/kg" },
];

export type FncCapture = { status: "saved"; valueDate: string; created: number; /** Almacafé branch prices stored for the companies (0 when the table is missing or already stored). */ almacafe: number };

/**
 * Whether it runs is decided by the server environment (`FEATURE_FNC_PDF`, checked by the job), not by a setting.
 * A failure writes nothing, so the last valid quote stays and ages into "desactualizado".
 * shortcut: downloads inside the transaction; one run a day.
 */
export async function captureFnc(tx: TxContext, boss: Pick<PgBoss, "send">, companyId: CompanyId, download = downloadSheet): Promise<FncCapture> {
  // A global setting: any company reads the same value. Only the warning threshold is read from it.
  const settings = await readSetting(tx.db, companyId, "market.sources");

  const bytes = await download();
  const text = await extractText("application/pdf", bytes);
  const sheet = parseFncSheet(text);
  const branches = parseAlmacafeBranches(text);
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
    // The sheet wins over a first manual value of the day. A manual correction made AFTER the sheet was stored is the
    // latest version and is kept: the sheet does not overwrite it again. Locked first, or a save in between is missed.
    await lockQuote(tx.db, line.indicator, sheet.valueDate);
    const versions_ = await tx.db
      .select({ source: quote.source })
      .from(quote)
      .where(and(eq(quote.indicator, line.indicator), eq(quote.valueDate, sheet.valueDate)))
      .orderBy(desc(quote.version));
    const correctedByPerson = versions_[0]?.source === "manual" && versions_.some((row) => row.source === "pdf_auto");
    if (correctedByPerson) continue;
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
  // The branch table is a bonus of the same sheet: a missing or changed table stores nothing and never fails the main capture.
  const almacafe = await saveAlmacafe(tx.db, sheet.valueDate, branches);
  return { status: "saved", valueDate: sheet.valueDate, created, almacafe: almacafe.inserted };
}
