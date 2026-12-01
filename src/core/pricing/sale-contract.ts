import { z } from "zod";

const message = "Ingrese un número con punto decimal";
export const decimalString = z.string({ error: message }).trim().regex(/^-?\d+(\.\d+)?$/, { error: message });
export const nonNegativeDecimal = z.string({ error: message }).trim().regex(/^\d+(\.\d+)?$/, { error: "Ingrese un número de 0 o más, con punto decimal" });
const positive = nonNegativeDecimal.refine((v) => /[1-9]/.test(v), { error: "El valor debe ser mayor que 0" });

const fixedOn = z.iso.date({ error: "Indique la fecha de fijación" });
const kcSource = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("CLOSE_OF_DAY") }),
  z.strictObject({ source: z.literal("FIXED"), value: positive, fixedOn }),
]);
const trmSource = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("OF_DAY") }),
  z.strictObject({ source: z.literal("FIXED"), value: positive, fixedOn }),
]);

/** The three closed sale variants (11 DEC-02). */
export const saleFormulaSchema = z.discriminatedUnion("variant", [
  z.strictObject({ variant: z.literal("INTL_EXCHANGE_PLUS_DIFF"), differential: decimalString, reference: z.enum(["FOT", "FOB"]), kc: kcSource, trm: trmSource }),
  z.strictObject({ variant: z.literal("NAT_FNC_DAY"), adjustment: z.strictObject({ mode: z.enum(["COP_CARGA", "PCT"]), value: decimalString }) }),
  z.strictObject({ variant: z.literal("NAT_FIXED_PRICE"), fixedPrice: positive }),
]);
export type SaleFormula = z.infer<typeof saleFormulaSchema>;

export const saleContractSchema = z
  .strictObject({
    name: z.string().trim().min(1, { error: "El nombre es obligatorio" }),
    coffeeType: z.string().min(1, { error: "Elija el tipo de café" }),
    formula: saleFormulaSchema,
    pasilla: z.enum(["FNC_PRICE", "OWN_PRICE", "ZERO"]),
    pasillaOwnPriceCopKg: nonNegativeDecimal.nullable(),
    /** Only active contracts are computed and published. */
    active: z.boolean(),
    /** Reference contract of its coffee type for the User band; without one, the lowest PMP wins (DEC-05). */
    isReference: z.boolean(),
  })
  .superRefine((c, ctx) => {
    if (c.formula.variant !== "INTL_EXCHANGE_PLUS_DIFF" && c.pasilla === "FNC_PRICE")
      ctx.addIssue({ code: "custom", path: ["pasilla"], message: "La pasilla ya está en el precio nacional: se contaría dos veces" });
    if (c.pasilla === "OWN_PRICE" && c.pasillaOwnPriceCopKg === null)
      ctx.addIssue({ code: "custom", path: ["pasillaOwnPriceCopKg"], message: "Indique el precio propio de la pasilla" });
  });
export type SaleContract = z.infer<typeof saleContractSchema>;

export const saleTypeOf = (formula: SaleFormula) => (formula.variant === "INTL_EXCHANGE_PLUS_DIFF" ? "INTERNATIONAL" : "NATIONAL");
