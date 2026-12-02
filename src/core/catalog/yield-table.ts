import { Decimal } from "decimal.js";
import { z } from "zod";
import { positiveDecimal } from "./units";

/** Accepted FR range of an operation and of the base FR (DEC-03). */
export const frSchema = z
  .string({ error: "Ingrese el factor de rendimiento" })
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, { error: "El factor debe ser un número positivo con máximo 2 decimales", abort: true })
  .refine((v) => new Decimal(v).gte(80) && new Decimal(v).lte(130), { error: "El factor de rendimiento va de 80 a 130" });

const nonNegative = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)?$/, { error: "Ingrese un número de 0 o más, con punto decimal" });

const FR_RANGE = "El factor va de 80 a 130";

export const yieldRowSchema = z
  .strictObject({
    fr: z.number({ error: FR_RANGE }).int({ error: "El factor de la tabla es un número entero" }).min(80, { error: FR_RANGE }).max(130, { error: FR_RANGE }),
    kgExcelso: positiveDecimal,
    kgPasilla: nonNegative,
  })
  // Published figures are rounded to 2 decimals (DEC-03 control).
  .refine((row) => !/^\d+(\.\d+)?$/.test(row.kgExcelso) || new Decimal(8750).div(row.fr).minus(row.kgExcelso).abs().lt("0.01"), {
    path: ["kgExcelso"],
    error: "Los kg de excelso deben ser 8750 / FR",
  });
export type YieldRow = z.infer<typeof yieldRowSchema>;

export const yieldRowsSchema = z
  .array(yieldRowSchema)
  .min(1, { error: "La tabla necesita al menos una fila" })
  .refine((rows) => new Set(rows.map((r) => r.fr)).size === rows.length, { error: "Hay factores repetidos" });

/** Only the rows verified in 06 §2 (FNC sheet of 30-nov-2026); the other FRs are not in the repo. */
export const SEED_YIELD_ROWS: readonly YieldRow[] = yieldRowsSchema.parse([
  { fr: 88, kgExcelso: "99.43", kgPasilla: "2.13" },
  { fr: 94, kgExcelso: "93.09", kgPasilla: "8.16" },
  { fr: 100, kgExcelso: "87.50", kgPasilla: "12.81" },
]);
