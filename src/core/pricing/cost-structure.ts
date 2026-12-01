import { z } from "zod";
import { nonNegativeDecimal } from "./decimals";

export const COST_CONCEPTS = ["PLANT_TRANSPORT", "MILLING", "BAGS", "SAMPLING", "PORT_TRANSPORT", "EXPORT_LOGISTICS", "FINANCING", "LEVY", "COMMISSION", "CERTIFICATION", "OTHER"] as const;
const SALE_TYPES = ["INTERNATIONAL", "NATIONAL"] as const;
type SaleType = (typeof SALE_TYPES)[number];

const percent = nonNegativeDecimal.refine((v) => Number(v) <= 100, { error: "El porcentaje va de 0 a 100" });

/** Percentages are on the gross income of the contract (DEC-04). */
const costSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("FIXED"), value: nonNegativeDecimal, unit: z.enum(["USC_LB_EXC", "COP_CARGA", "COP_KG_PERG"]) }),
  z.strictObject({ mode: z.literal("PCT"), value: percent }),
]);

const conceptSchema = z.strictObject({
  concept: z.enum(COST_CONCEPTS),
  appliesTo: z.array(z.enum(SALE_TYPES)).min(1),
  onlyIfReference: z.enum(["FOB", "FOT"]).optional(),
  /** Null: pending. */
  cost: costSchema.nullable(),
});
export type CostConcept = z.infer<typeof conceptSchema>;

export const costStructureSchema = z.strictObject({
  concepts: z.array(conceptSchema).max(40),
  /** Percent of gross income. Null: pending. */
  marginPct: percent.nullable(),
});
export type CostStructure = z.infer<typeof costStructureSchema>;

const both: SaleType[] = ["INTERNATIONAL", "NATIONAL"];
const intl: SaleType[] = ["INTERNATIONAL"];
const usc = (concept: CostConcept["concept"], value: string, appliesTo: SaleType[], onlyIfReference?: "FOB") => ({
  concept,
  appliesTo,
  onlyIfReference,
  cost: { mode: "FIXED" as const, value, unit: "USC_LB_EXC" as const },
});

/** Initial values of 11 DEC-04 (to be validated). Commission and margin stay empty: no band until the client sets them. */
export const DEFAULT_COST_STRUCTURE: CostStructure = costStructureSchema.parse({
  concepts: [
    usc("PLANT_TRANSPORT", "2", both),
    usc("MILLING", "3.15", intl),
    usc("BAGS", "1.75", intl),
    usc("SAMPLING", "2", intl),
    usc("PORT_TRANSPORT", "3", intl, "FOB"),
    usc("EXPORT_LOGISTICS", "1.6", intl, "FOB"),
    usc("FINANCING", "2.5", both),
    usc("LEVY", "6", intl),
    { concept: "COMMISSION", appliesTo: both, cost: null },
  ],
  marginPct: null,
});

/** Complete: margin set, a commission listed for the sale type and no applicable concept pending (plan §5.3.6). */
export function isStructureComplete(structure: CostStructure, saleType: SaleType): boolean {
  const applicable = structure.concepts.filter((c) => c.appliesTo.includes(saleType));
  return structure.marginPct !== null && applicable.some((c) => c.concept === "COMMISSION") && applicable.every((c) => c.cost !== null);
}
