import { z } from "zod";

// Everything here can reach a USER. Never add contract, cost, margin or exact price fields (plan §6.4).

export const bandInput = z.strictObject({
  coffeeType: z.string().min(1, { error: "Elija el tipo de café" }).max(40),
  fr: z.coerce.number().int().min(80, { error: "El factor va de 80 a 130" }).max(130, { error: "El factor va de 80 a 130" }),
  /** What the person intends to pay, COP per carga. */
  price: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d+)?$/, { error: "Ingrese el precio en pesos por carga, sin puntos de miles", abort: true })
    .refine((value) => Number(value) > 0, { error: "El precio debe ser mayor que 0" })
    .optional(),
});
export type BandInput = z.input<typeof bandInput>;

const gridCop = z.number().int().nonnegative();
export const bandUserOutput = z.strictObject({
  date: z.iso.date(),
  status: z.enum(["OK", "NO_PRICE_TODAY", "NOT_VIABLE", "PENDING_SETUP"]),
  band: z.strictObject({ lowCopCarga: gridCop, highCopCarga: gridCop, lowCopKg: z.number(), highCopKg: z.number() }).nullable(),
  light: z.enum(["GREEN", "YELLOW", "RED"]).nullable(),
});
export type BandUserOutput = z.infer<typeof bandUserOutput>;

export const bandOptionsInput = z.strictObject({});
export const bandOptionsOutput = z.strictObject({
  coffeeTypes: z.array(z.strictObject({ code: z.string(), name: z.string() })),
  publishedFr: z.array(z.number().int()),
});
export type BandOptions = z.infer<typeof bandOptionsOutput>;
