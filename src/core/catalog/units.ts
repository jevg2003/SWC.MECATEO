import { Decimal } from "decimal.js";
import { z } from "zod";

/** Cup score of a specialty coffee, assumed on the 0-100 scale (R-23). */
export const cupScoreSchema = z
  .string()
  .trim()
  .refine((v) => /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) <= 100, { error: "El puntaje de taza va de 0 a 100, máximo 2 decimales" });

const required = "Ingrese un número mayor que 0, con punto decimal";

/** A strictly positive decimal as text: every conversion factor and quantity goes through this. */
export const positiveDecimal = z
  .string({ error: required })
  .trim()
  .regex(/^\d+(\.\d+)?$/, { error: required, abort: true })
  .refine((v) => new Decimal(v).gt(0), { error: "El factor debe ser mayor que 0" });

const code = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_]{0,39}$/, { error: "Código en minúsculas, números y guion bajo (empieza con letra)" });
export const coffeeTypeCodeSchema = code.brand<"CoffeeTypeCode">();
export type CoffeeTypeCode = z.infer<typeof coffeeTypeCodeSchema>;
export const unitCodeSchema = code.brand<"UnitCode">();
export type UnitCode = z.infer<typeof unitCodeSchema>;

export const unitSchema = z.strictObject({
  code: unitCodeSchema,
  name: z.string().trim().min(1, { error: "El nombre es obligatorio" }),
  kgPerUnit: positiveDecimal,
  /** Null: valid for every coffee type. */
  onlyCoffeeType: coffeeTypeCodeSchema.nullable(),
  active: z.boolean(),
});
export type Unit = z.infer<typeof unitSchema>;

/** Initial units of DEC-03. Mirrors the seed migration. */
export const DEFAULT_UNITS: readonly Unit[] = z.array(unitSchema).parse([
  { code: "kg", name: "Kilogramo", kgPerUnit: "1", onlyCoffeeType: null, active: true },
  // 1 kg = 2.20462 lb.
  { code: "lb", name: "Libra", kgPerUnit: "0.45359290943563970", onlyCoffeeType: null, active: true },
  { code: "carga_125", name: "Carga de 125 kg", kgPerUnit: "125", onlyCoffeeType: null, active: true },
  { code: "arroba_12_5", name: "Arroba de 12,5 kg", kgPerUnit: "12.5", onlyCoffeeType: null, active: true },
  { code: "saco_70_exc", name: "Saco de 70 kg (excelso)", kgPerUnit: "70", onlyCoffeeType: "excelso", active: true },
]);
