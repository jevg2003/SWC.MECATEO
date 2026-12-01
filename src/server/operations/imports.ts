import { createHash } from "node:crypto";
import Papa from "papaparse";
import { EXPIRED_PREVIEW, IMPORT_LIMITS, operationInputSchema, type ImportPreview, type OperationInput, type RowNote } from "@/contracts/operations";
import { AppError } from "@/contracts/shared/errors";
import { COLUMNS, type Column } from "@/core/operations/import-row";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import * as repo from "../db/operations-repository";
import { readImportFile, type ImportedRow } from "./import-file";
import { createResolver, type ResolvedRow } from "./resolve";

const PREVIEW_TTL_MS = 30 * 60_000;

/** Text a spreadsheet would run as a formula; negative numbers are left alone. */
const FORMULA = /^(?!-?[\d.,]+$)[=+\-@\t\r]/;

/** The rejected rows with the template columns plus `motivo`, ready to fix and upload again. */
function errorCsvOf(rows: { source: ImportedRow; notes: RowNote[] }[]): string | null {
  if (rows.length === 0) return null;
  return Papa.unparse(
    {
      fields: [...COLUMNS, "motivo"],
      data: rows.map(({ source, notes }) => [...COLUMNS.map((column) => source.raw[column]), notes.map((n) => `${n.column}: ${n.reason}`).join("; ")]),
    },
    { delimiter: ";", escapeFormulae: FORMULA },
  );
}

/** Row schema first; a cell the reader refused keeps its own reason. */
function parseRow(source: ImportedRow): { input: OperationInput } | { issues: RowNote[] } {
  const filled = Object.fromEntries(Object.entries(source.values).filter(([, value]) => value !== ""));
  const parsed = operationInputSchema.safeParse(filled);
  const unread = new Set(source.issues.map((i) => i.column));
  const issues: RowNote[] = [...source.issues];
  for (const issue of parsed.error?.issues ?? []) {
    const column = (issue.path[0] ?? "fila") as Column;
    if (!unread.has(column)) issues.push({ column, reason: source.values[column] === "" ? "Es obligatorio" : issue.message });
  }
  return parsed.success && issues.length === 0 ? { input: parsed.data } : { issues };
}

export async function importPreview(db: Db, file: File, actor: Actor): Promise<ImportPreview> {
  const sources = await readImportFile(file, IMPORT_LIMITS);
  const resolve = await createResolver(db, actor.companyId);

  const checked = [];
  for (const source of sources) {
    const parsed = parseRow(source);
    if ("issues" in parsed) checked.push({ source, issues: parsed.issues });
    else checked.push({ source, input: parsed.input, resolution: await resolve(parsed.input) });
  }

  const keys = checked.flatMap((c) => (c.resolution?.ok ? [c.resolution.row.dedupeKey] : []));
  const stored = await repo.activeIdsByKey(db, actor.companyId, keys);
  const seen = new Map<string, number>();
  const valid: OperationInput[] = [];
  const reported: ImportPreview["rows"] = [];
  const rejected: { source: ImportedRow; notes: RowNote[] }[] = [];
  const totals = { valid: 0, errors: 0, duplicates: 0, warnings: 0 };

  for (const { source, input, resolution, issues } of checked) {
    const reject = (status: "error" | "duplicate", notes: RowNote[]) => {
      totals[status === "error" ? "errors" : "duplicates"] += 1;
      reported.push({ row: source.row, status, issues: notes, warnings: [] });
      rejected.push({ source, notes });
    };
    if (!input || !resolution?.ok) {
      reject("error", resolution && !resolution.ok ? resolution.issues : (issues ?? []));
      continue;
    }
    const { dedupeKey } = resolution.row;
    const existing = stored.get(dedupeKey);
    const first = seen.get(dedupeKey);
    if (existing || first) {
      const column = input.id_externo ? "id_externo" : "fila";
      reject("duplicate", [{ column, reason: existing ? `operación existente #${existing}` : `duplicado de fila ${first}` }]);
      continue;
    }
    seen.set(dedupeKey, source.row);
    valid.push(input);
    totals.valid += 1;
    if (resolution.warnings.length === 0) continue;
    totals.warnings += 1;
    reported.push({ row: source.row, status: "valid", issues: [], warnings: resolution.warnings });
  }

  // Each upload sweeps the old ones: no cron for a table only uploads grow.
  await repo.purgeExpiredBatches(db, actor.companyId);
  const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS);
  const batchId = await repo.insertImportBatch(db, actor.companyId, {
    createdBy: actor.email,
    fileSha256: createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex"),
    rows: valid,
    summary: totals,
    expiresAt,
  });
  return { batchId, expiresAt: expiresAt.toISOString(), totals, rows: reported, errorCsv: errorCsvOf(rejected) };
}

/** Must run inside a transaction: every row of the batch goes in, or none. Confirming twice creates nothing. */
export async function importConfirm(db: Db, batchId: string, actor: Actor) {
  const batch = await repo.lockImportBatch(db, actor.companyId, batchId, actor.email);
  if (!batch) throw new AppError("NOT_FOUND", "La vista previa no existe; suba el archivo de nuevo");
  if (batch.confirmedAt) return { created: 0, skipped: 0 };
  if (batch.expiresAt.getTime() <= Date.now()) throw new AppError("CONFLICT", EXPIRED_PREVIEW);

  const inputs = operationInputSchema.array().parse(batch.rows);
  const resolve = await createResolver(db, actor.companyId);
  const rows: (ResolvedRow & { createdBy: string })[] = [];
  for (const input of inputs) {
    // Checked again: the catalog may have changed since the preview.
    const resolution = await resolve(input);
    if (resolution.ok) rows.push({ ...resolution.row, createdBy: actor.email, importBatchId: batch.id });
  }
  const saved = await repo.insertOperations(db, actor.companyId, rows);
  await repo.insertOperationAudit(
    db,
    actor.companyId,
    actor.email,
    "operation.import",
    saved.map((after) => ({ id: after.id, after })),
  );
  await repo.markBatchConfirmed(db, actor.companyId, batch.id);
  return { created: saved.length, skipped: inputs.length - saved.length };
}
