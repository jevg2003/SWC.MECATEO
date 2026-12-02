import { z } from "zod";
import { cupScoreSchema } from "@/core/catalog/units";
import { frSchema } from "@/core/catalog/yield-table";

/** Columns of the `operaciones` sheet and of the CSV (11 DEC-07). The manual form uses the same names. */
export const COLUMNS = [
  "id_externo",
  "fecha",
  "tipo_operacion",
  "tipo_cafe",
  "cantidad",
  "unidad",
  "factor_rendimiento",
  "precio_unitario",
  "moneda",
  "unidad_precio",
  "contraparte",
  "tipo_venta",
  "bolsa_usc_lb",
  "diferencial_usc_lb",
  "trm",
  "documento_soporte",
  "observaciones",
  "puntaje_taza",
] as const;
export type Column = (typeof COLUMNS)[number];

export const REQUIRED_COLUMNS: readonly Column[] = [
  "fecha",
  "tipo_operacion",
  "tipo_cafe",
  "cantidad",
  "unidad",
  "precio_unitario",
  "moneda",
  "unidad_precio",
  "contraparte",
];

export const NUMERIC_COLUMNS: readonly Column[] = ["cantidad", "factor_rendimiento", "precio_unitario", "bolsa_usc_lb", "diferencial_usc_lb", "trm", "puntaje_taza"];

export const OPERATION_TYPES = ["COMPRA", "VENTA"] as const;
export const UNITS = ["KG", "CARGA", "ARROBA", "SACO_70", "LB"] as const;
export const CURRENCIES = ["COP", "USD"] as const;
export const PRICE_UNITS = ["CARGA", "KG", "ARROBA", "LB", "USC_LB"] as const;
export const SALE_TYPES = ["INTERNACIONAL", "NACIONAL"] as const;

/** DEC-07 unit names to the codes of the unit catalog. */
// shortcut: the five units of DEC-07 only; units an Administrator adds are not accepted until the template lists them.
export const UNIT_CATALOG_CODE: Record<(typeof UNITS)[number], string> = {
  KG: "kg",
  CARGA: "carga_125",
  ARROBA: "arroba_12_5",
  SACO_70: "saco_70_exc",
  LB: "lb",
};

/** `1.234,5` to `1234.5`; null when it is not a number written with decimal comma. */
export function fromCommaDecimal(text: string): string | null {
  return /^-?([1-9]\d{0,2}(\.\d{3})+|\d+)(,\d+)?$/.test(text) ? text.replaceAll(".", "").replace(",", ".") : null;
}

const text = (max: number) => z.string().trim().max(max, { error: `Máximo ${max} caracteres` });
const optionalText = (max: number) => text(max).default("");
const requiredText = (max: number) => text(max).min(1, { error: "Es obligatorio" });

/** A decimal as text (never a float), with a point. */
const decimal = (pattern: RegExp, error: string) => text(20).refine((v) => v === "" || pattern.test(v), { error });
const POSITIVE = /^(?=.*[1-9])\d+(\.\d+)?$/;
const positive = () => decimal(POSITIVE, "Debe ser un número mayor que 0");
/** A required decimal; the minimum length is what marks the form field as required. */
const required = (pattern: RegExp, error: string) => requiredText(20).refine((v) => v === "" || pattern.test(v), { error });

const choice = <const T extends readonly [string, ...string[]]>(values: T) => z.enum(values, { error: `Use ${values.join(", ")}` });

export const operationFields = {
  id_externo: optionalText(64),
  fecha: z.iso
    .date({ error: "Use una fecha AAAA-MM-DD" })
    .refine((v) => v >= "2000-01-01", { error: "La fecha no puede ser anterior a 2000-01-01" }),
  tipo_operacion: choice(OPERATION_TYPES),
  tipo_cafe: requiredText(40),
  cantidad: required(/^(?=.*[1-9])\d+(\.\d{1,3})?$/, "Debe ser un número mayor que 0 con máximo 3 decimales"),
  unidad: choice(UNITS),
  factor_rendimiento: text(20)
    .refine((v) => v === "" || frSchema.safeParse(v).success, { error: "El factor de rendimiento va de 80 a 130, máximo 2 decimales" })
    .default(""),
  precio_unitario: required(POSITIVE, "Debe ser un número mayor que 0"),
  moneda: choice(CURRENCIES),
  unidad_precio: choice(PRICE_UNITS),
  contraparte: requiredText(120),
  tipo_venta: z.union([z.literal(""), z.enum(SALE_TYPES)], { error: "Use INTERNACIONAL o NACIONAL" }).default(""),
  bolsa_usc_lb: positive().default(""),
  diferencial_usc_lb: decimal(/^-?\d+(\.\d+)?$/, "Debe ser un número").default(""),
  trm: positive().default(""),
  documento_soporte: optionalText(64),
  observaciones: optionalText(500),
  puntaje_taza: text(20)
    .refine((v) => v === "" || cupScoreSchema.safeParse(v).success, { error: "El puntaje de taza va de 0 a 100, máximo 2 decimales" })
    .default(""),
};

type Fields = z.infer<z.ZodObject<typeof operationFields>>;

/** Rules between columns (DEC-07). */
export function crossFieldRules(row: Fields, ctx: z.RefinementCtx): void {
  const issue = (column: Column, message: string) => ctx.addIssue({ code: "custom", path: [column], message });
  if (row.unidad_precio === "USC_LB" && row.moneda !== "USD") issue("moneda", "USC_LB exige moneda USD");
  if (row.tipo_operacion === "COMPRA") {
    if (row.tipo_venta) issue("tipo_venta", "Debe quedar vacío en una compra");
    return;
  }
  if (!row.tipo_venta) issue("tipo_venta", "Es obligatorio en una venta");
  if (row.tipo_venta !== "INTERNACIONAL") return;
  if (!row.bolsa_usc_lb) issue("bolsa_usc_lb", "Es obligatorio en una venta internacional");
  if (!row.diferencial_usc_lb) issue("diferencial_usc_lb", "Es obligatorio en una venta internacional");
}

export const operationInputSchema = z.strictObject(operationFields).superRefine(crossFieldRules);
export type OperationInput = z.infer<typeof operationInputSchema>;
