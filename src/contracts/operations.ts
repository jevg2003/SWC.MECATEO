import { z } from "zod";
import { COLUMNS, CURRENCIES, OPERATION_TYPES, PRICE_UNITS, SALE_TYPES, UNITS, crossFieldRules, operationFields } from "@/core/operations/import-row";

export { operationInputSchema, type OperationInput } from "@/core/operations/import-row";

/** Import limits (11 DEC-07). */
export const importSettingsSchema = z.strictObject({
  maxRows: z.number().int().positive().default(5000),
  maxMB: z.number().positive().default(5),
});
export const IMPORT_LIMITS = importSettingsSchema.parse({});
export const EXPIRED_PREVIEW = "La vista previa venció; suba el archivo de nuevo";
export const TEMPLATE_URL = "/plantillas/operaciones-v1.xlsx";

const id = z.number().int().positive();

export const updateOperationInput = z.strictObject({ id, ...operationFields }).superRefine(crossFieldRules);
export const voidOperationInput = z.strictObject({
  id,
  reason: z.string().trim().min(1, { error: "Indique el motivo de la anulación" }).max(500, { error: "Máximo 500 caracteres" }),
});

export const listOperationsInput = z.strictObject({ page: z.coerce.number().int().min(1).default(1) });

export const operationSchema = z.strictObject({
  id,
  date: z.iso.date(),
  operationType: z.enum(OPERATION_TYPES),
  coffeeType: z.string(),
  quantity: z.string(),
  unit: z.enum(UNITS),
  kg: z.string(),
  fr: z.string(),
  frSource: z.enum(["row", "base"]),
  yieldVersion: z.number().int().nullable(),
  unitPrice: z.string(),
  currency: z.enum(CURRENCIES),
  priceUnit: z.enum(PRICE_UNITS),
  counterparty: z.string(),
  saleType: z.enum(SALE_TYPES).nullable(),
  kcUscLb: z.string().nullable(),
  differentialUscLb: z.string().nullable(),
  trm: z.string().nullable(),
  cupScore: z.string().nullable(),
  externalId: z.string().nullable(),
  supportDocument: z.string().nullable(),
  notes: z.string().nullable(),
  createdBy: z.string(),
  voidedAt: z.iso.datetime().nullable(),
  voidReason: z.string().nullable(),
  /** Whether the person asking may edit or void it. The server checks it again on every write. */
  canEdit: z.boolean(),
});
export type Operation = z.infer<typeof operationSchema>;

export const listOperationsOutput = z.strictObject({
  items: z.array(operationSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type OperationList = z.infer<typeof listOperationsOutput>;

const rowNoteSchema = z.strictObject({ column: z.enum([...COLUMNS, "fila"]), reason: z.string() });
export type RowNote = z.infer<typeof rowNoteSchema>;

export const savedOperationOutput = z.strictObject({ id, warnings: z.array(rowNoteSchema) });
export const voidedOperationOutput = z.strictObject({ id });

export const importPreviewInput = z.strictObject({
  file: z
    .instanceof(File, { error: "Adjunte un archivo .xlsx o .csv" })
    .refine((file) => file.size <= IMPORT_LIMITS.maxMB * 1024 * 1024, { error: `El archivo supera ${IMPORT_LIMITS.maxMB} MB` }),
});

export const importPreviewOutput = z.strictObject({
  batchId: z.uuid(),
  expiresAt: z.iso.datetime(),
  totals: z.strictObject({ valid: z.number().int(), errors: z.number().int(), duplicates: z.number().int(), warnings: z.number().int() }),
  /** Only the rows that have something to say: errors, duplicates and warnings. `row` is the spreadsheet row. */
  rows: z.array(
    z.strictObject({
      row: z.number().int(),
      status: z.enum(["valid", "error", "duplicate"]),
      issues: z.array(rowNoteSchema),
      warnings: z.array(rowNoteSchema),
    }),
  ),
  /** The rejected rows with the same columns plus `motivo`; null when there are none. */
  errorCsv: z.string().nullable(),
});
export type ImportPreview = z.infer<typeof importPreviewOutput>;

export const importConfirmInput = z.strictObject({ batchId: z.uuid() });
export const importConfirmOutput = z.strictObject({ created: z.number().int(), skipped: z.number().int() });
export type ImportResult = z.infer<typeof importConfirmOutput>;

/** R-13. Prices only: nothing here may carry costs or margins (a USER reads it). */
export const comparisonInput = z
  .strictObject({
    from: z.iso.date({ error: "Indique desde qué fecha" }).optional(),
    to: z.iso.date({ error: "Indique hasta qué fecha" }).optional(),
    coffeeType: z.string().min(1).max(40).default("pergamino_seco"),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ["to"], error: "La fecha final no puede ser anterior a la inicial" });

const side = z.strictObject({
  count: z.number().int(),
  /** Operations left out: dollar prices without a TRM. */
  excluded: z.number().int(),
  kg: z.string(),
  avgCopCarga: z.string().nullable(),
  vsFncPct: z.string().nullable(),
  vsCompetitorsPct: z.string().nullable(),
});
export const comparisonOutput = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  coffeeType: z.string(),
  purchases: side,
  sales: side,
  /** Average FNC price of the period; only for dry parchment, the coffee it quotes. */
  market: z.strictObject({ fncCopCarga: z.string().nullable(), days: z.number().int() }),
  competitors: z.strictObject({ copCarga: z.string().nullable(), prices: z.number().int() }),
});
export type Comparison = z.infer<typeof comparisonOutput>;
