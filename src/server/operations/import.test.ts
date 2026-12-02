import { readFileSync } from "node:fs";
import { eq, like } from "drizzle-orm";
import readXlsxFile from "read-excel-file/node";
import writeExcelFile from "write-excel-file/node";
import { describe, expect, it } from "vitest";
import { IMPORT_LIMITS } from "@/contracts/operations";
import { COLUMNS, type Column } from "@/core/operations/import-row";
import type { Db } from "../db/client";
import { importBatch, operation } from "../db/schema";
import { hasTestDb, useTestDb } from "../db/test-db";
import { readImportFile } from "./import-file";
import { ADMIN, OTHER, USER, api, auditOf, csvFile, purchase, type SheetRow } from "./test-kit";

const row = (n: number, change: SheetRow = {}): SheetRow => ({ ...purchase, id_externo: `OPS-${n}`, ...change });
// 7 valid, 2 invalid, 1 duplicate. Spreadsheet rows 2..11.
const tenRows = [...[1, 2, 3, 4, 5, 6, 7].map((n) => row(n)), row(8, { cantidad: "0" }), row(9, { tipo_cafe: "no_existe" }), row(1)];

const mine = (db: Db) => db.select().from(operation).where(like(operation.externalId, "OPS-%"));

describe("reading .csv and .xlsx (F3-2)", () => {
  it("gives the same rows for the same content, reading 1.234,5 as 1234.5", async () => {
    const csv = csvFile([row(1, { cantidad: "1.234,5", precio_unitario: "2000000,25" })]);
    const header = COLUMNS.map((value) => ({ value, type: String }));
    const cell = (column: Column) => {
      if (column === "fecha") return { value: new Date("2026-11-03T00:00:00Z"), type: Date, format: "yyyy-mm-dd" };
      if (column === "cantidad") return { value: 1234.5, type: Number };
      if (column === "precio_unitario") return { value: 2000000.25, type: Number };
      const value = row(1)[column];
      return value ? { value, type: String } : null;
    };
    const buffer = await writeExcelFile([{ sheet: "operaciones", data: [header, [null], COLUMNS.map(cell)] }]).toBuffer();
    const fromXlsx = await readImportFile(new File([new Uint8Array(buffer)], "compras.xlsx"), IMPORT_LIMITS);
    const fromCsv = await readImportFile(csv, IMPORT_LIMITS);

    expect(fromCsv[0]).toMatchObject({ row: 2, values: { cantidad: "1234.5", precio_unitario: "2000000.25", fecha: "2026-11-03" }, issues: [] });
    expect(fromXlsx.map((r) => r.values)).toEqual(fromCsv.map((r) => r.values));
    // The blank row of the sheet is skipped but keeps its place in the numbering.
    expect(fromXlsx[0].row).toBe(3);
  });

  it("reports a decimal point in CSV instead of guessing", async () => {
    const [read] = await readImportFile(csvFile([row(1, { cantidad: "1234.5" })]), IMPORT_LIMITS);
    expect(read.issues).toEqual([{ column: "cantidad", reason: "Use coma decimal, por ejemplo 1.234,5" }]);
  });

  it("rejects more than 5.000 rows and unreadable files with a message", async () => {
    const many = csvFile(Array.from({ length: 5001 }, (_, i) => row(i)));
    await expect(readImportFile(many, IMPORT_LIMITS)).rejects.toThrow("El archivo supera 5.000 filas");
    await expect(readImportFile(new File(["x"], "a.xlsx"), IMPORT_LIMITS)).rejects.toThrow("No se pudo leer");
    await expect(readImportFile(new File(["x"], "a.pdf"), IMPORT_LIMITS)).rejects.toThrow(".xlsx o .csv");
    await expect(readImportFile(new File([`${COLUMNS.join(";")};otra`], "a.csv"), IMPORT_LIMITS)).rejects.toThrow("Columnas desconocidas: otra");
    await expect(readImportFile(new File(["fecha\n1"], "a.csv"), IMPORT_LIMITS)).rejects.toThrow("Faltan columnas");
    await expect(readImportFile(new File([new Uint8Array([0x63, 0xf3, 0x64])], "a.csv"), IMPORT_LIMITS)).rejects.toThrow("UTF-8");
  });
});

describe.skipIf(!hasTestDb)("import preview and confirm (F3-3, F3-4)", () => {
  const db = useTestDb();

  it("reports row, column and reason, creates the 7 valid rows once and audits them", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const preview = await ops.upload(USER, csvFile(tenRows));
      expect(preview.status).toBe(200);
      expect(preview.body.totals).toEqual({ valid: 7, errors: 2, duplicates: 1, warnings: 7 });
      const rejected = preview.body.rows.filter((r: { status: string }) => r.status !== "valid");
      expect(rejected).toMatchObject([
        { row: 9, status: "error", issues: [{ column: "cantidad", reason: "Debe ser un número mayor que 0 con máximo 3 decimales" }] },
        { row: 10, status: "error", issues: [{ column: "tipo_cafe" }] },
        { row: 11, status: "duplicate", issues: [{ column: "id_externo", reason: "duplicado de fila 2" }] },
      ]);
      const [header, first] = preview.body.errorCsv.split("\r\n");
      expect(header).toBe([...COLUMNS, "motivo"].join(";"));
      expect(first).toContain("OPS-8");
      expect(first).toContain("cantidad: Debe ser un número mayor que 0");
      expect(await mine(tx.db)).toHaveLength(0);

      expect((await ops.confirm(OTHER, preview.body.batchId)).status).toBe(404);
      expect((await ops.confirm(USER, preview.body.batchId)).body).toEqual({ created: 7, skipped: 0 });
      const saved = await mine(tx.db);
      expect(saved).toHaveLength(7);
      expect(saved[0]).toMatchObject({ createdBy: USER, kg: "1250", importBatchId: preview.body.batchId, yieldVersion: expect.any(Number) });
      expect((await auditOf(tx)).filter((a) => a.action === "operation.import")).toHaveLength(7);

      expect((await ops.confirm(USER, preview.body.batchId)).body).toEqual({ created: 0, skipped: 0 });
      expect(await mine(tx.db)).toHaveLength(7);

      // Uploading again finds them in the database.
      const again = await ops.upload(ADMIN, csvFile([row(1)]));
      expect(again.body.rows[0]).toMatchObject({ status: "duplicate", issues: [{ reason: expect.stringMatching(/^operación existente #\d+$/) }] });
    }));

  it("answers the expiry message for an old preview and creates nothing", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const preview = await ops.upload(USER, csvFile([row(1)]));
      const [batch] = await tx.db.select().from(importBatch).where(eq(importBatch.id, preview.body.batchId));
      expect(batch.expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
      expect(batch.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(30 * 60_000);

      await tx.db.update(importBatch).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(importBatch.id, batch.id));
      expect(await ops.confirm(USER, batch.id)).toMatchObject({ status: 409, body: { message: "La vista previa venció; suba el archivo de nuevo" } });
      expect(await mine(tx.db)).toHaveLength(0);
    }));

  it("rejects 6 MB, 5.001 rows and a cross-site multipart upload", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const big = await ops.upload(USER, new File([new Uint8Array(6 * 1024 * 1024)], "a.csv"));
      expect(big).toMatchObject({ status: 400, body: { fields: { file: ["El archivo supera 5 MB"] } } });
      const long = await ops.upload(USER, csvFile(Array.from({ length: 5001 }, (_, i) => row(i))));
      expect(long).toMatchObject({ status: 409, body: { message: "El archivo supera 5.000 filas" } });
      expect((await ops.upload(USER, csvFile([row(1)]), { origin: "https://evil.example" })).status).toBe(403);
      expect(await tx.db.select().from(importBatch).where(eq(importBatch.createdBy, USER))).toHaveLength(0);
    }));

  it("imports 0 rows from the empty template without error", () =>
    db.rollback(async (tx) => {
      const ops = api(tx);
      const template = new File([new Uint8Array(readFileSync("public/plantillas/operaciones-v1.xlsx"))], "operaciones-v1.xlsx");
      const preview = await ops.upload(USER, template);
      expect(preview).toMatchObject({ status: 200, body: { totals: { valid: 0, errors: 0, duplicates: 0 }, rows: [], errorCsv: null } });
      expect((await ops.confirm(USER, preview.body.batchId)).body).toEqual({ created: 0, skipped: 0 });
    }));
});

describe("template (F3-4)", () => {
  it("has the three sheets and the columns of the row schema", async () => {
    const sheets = await readXlsxFile(readFileSync("public/plantillas/operaciones-v1.xlsx"));
    expect(sheets.map((s) => s.sheet)).toEqual(["operaciones", "instrucciones", "catalogos"]);
    expect(sheets[0].data).toEqual([[...COLUMNS]]);
  });
});
