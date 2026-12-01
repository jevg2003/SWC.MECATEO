import { z } from "zod";
import { coffeeTypeCodeSchema, cupScoreSchema, unitCodeSchema, unitSchema } from "@/core/catalog/units";
import { yieldRowSchema, yieldRowsSchema } from "@/core/catalog/yield-table";

const name = z.string().trim().min(1, { error: "El nombre es obligatorio" });

/** An empty box means no score; an update without the key keeps the stored one. */
const cupScore = z.union([z.literal("").transform(() => null), cupScoreSchema]).nullable().optional();

export const coffeeTypeSchema = z.strictObject({ code: coffeeTypeCodeSchema, name, active: z.boolean(), cupScore });
export type CoffeeType = z.infer<typeof coffeeTypeSchema>;

export const catalogInput = z.strictObject({});

export const catalogOutput = z.strictObject({
  /** `enabled`: the company handles it (R-24). A USER receives only those. */
  coffeeTypes: z.array(coffeeTypeSchema.extend({ enabled: z.boolean() })),
  units: z.array(unitSchema),
  /** Current version; null before the first one. */
  yieldTable: z
    .strictObject({ version: z.number().int(), validFrom: z.iso.datetime(), editedBy: z.string().nullable(), rows: z.array(yieldRowSchema) })
    .nullable(),
});
export type Catalog = z.infer<typeof catalogOutput>;

export const createCoffeeTypeInput = z.strictObject({ code: coffeeTypeCodeSchema, name, cupScore });
export const updateCoffeeTypeInput = coffeeTypeSchema;
export const createUnitInput = unitSchema.omit({ active: true });
/** The factor of a unit is fixed once created: a different factor is a different unit. */
export const updateUnitInput = unitSchema.pick({ code: true, name: true, active: true });
export const deleteCoffeeTypeInput = z.strictObject({ code: coffeeTypeCodeSchema });
export const deleteUnitInput = z.strictObject({ code: unitCodeSchema });
export const setCompanyTypesInput = z.strictObject({ codes: z.array(coffeeTypeCodeSchema).min(1, { error: "Elija al menos un tipo de café" }).max(100) });
export const companyTypesOutput = z.strictObject({ codes: z.array(z.string()) });
export const saveYieldTableInput = z.strictObject({ rows: yieldRowsSchema });

export const codeOutput = z.strictObject({ code: z.string() });
export const yieldVersionOutput = z.strictObject({ version: z.number().int() });
