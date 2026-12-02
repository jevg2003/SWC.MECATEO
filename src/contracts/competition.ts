import { z } from "zod";

export const COMPETITOR_KINDS = ["referencia", "cooperativa", "comercializadora"] as const;
export const CONFIDENCES = ["oficial", "publicado", "reportado"] as const;
/** Competitor purchase prices are in pesos. */
export const COMPETITION_UNITS = ["CARGA", "KG", "ARROBA"] as const;

const httpUrl = z.url({ protocol: /^https?$/, error: "Use una dirección http o https" }).max(500);
const optional = (schema: z.ZodType<string, string>) => z.union([z.literal("").transform(() => null), schema]).nullable().default(null);
const text = (max: number) => z.string().trim().max(max, { error: `Máximo ${max} caracteres` });
const required = (max: number) => text(max).min(1, { error: "Es obligatorio" });

export const competitionInput = z.strictObject({});
export const addCompetitorInput = z.strictObject({
  name: required(120),
  kind: z.enum(COMPETITOR_KINDS, { error: "Elija un tipo" }),
  url: optional(httpUrl),
  region: optional(text(80)),
});
export type AddCompetitorInput = z.infer<typeof addCompetitorInput>;
export const setCompetitorActiveInput = z.strictObject({ id: z.uuid(), active: z.boolean() });

/** `origin` is not an input: whatever arrives through this form is MANUAL. */
export const addPriceInput = z
  .strictObject({
    competitorId: z.uuid({ error: "Elija un competidor" }),
    date: z.iso.date({ error: "Indique la fecha del dato" }),
    point: optional(text(80)),
    coffeeType: required(40),
    price: required(20).refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, { error: "Debe ser un número mayor que 0" }),
    unit: z.enum(COMPETITION_UNITS, { error: "Elija una unidad" }),
    fr: optional(text(6).refine((v) => /^\d{2,3}(\.\d{1,2})?$/.test(v), { error: "Factor de rendimiento no válido" })),
    sourceUrl: optional(httpUrl),
    confidence: z.enum(CONFIDENCES).default("reportado"),
  })
  .refine((v) => v.confidence === "reportado" || v.sourceUrl !== null, { path: ["sourceUrl"], error: "Un dato oficial o publicado necesita su dirección" });
export type AddPriceInput = z.infer<typeof addPriceInput>;

export const priceSchema = z.strictObject({
  date: z.iso.date(),
  point: z.string().nullable(),
  coffeeType: z.string(),
  price: z.string(),
  unit: z.enum(COMPETITION_UNITS),
  fr: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  confidence: z.enum(CONFIDENCES),
  origin: z.enum(["AUTO", "MANUAL"]),
  enteredBy: z.string().nullable(),
  stale: z.boolean(),
});

export const competitorSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  kind: z.enum(COMPETITOR_KINDS),
  url: z.string().nullable(),
  region: z.string().nullable(),
  active: z.boolean(),
  /** Latest per coffee type and point; empty means "sin dato disponible". */
  prices: z.array(priceSchema),
});
export type Competitor = z.infer<typeof competitorSchema>;

export const competitionOutput = z.strictObject({
  coverage: z.strictObject({ withData: z.number().int(), total: z.number().int() }),
  competitors: z.array(competitorSchema),
});
export type Competition = z.infer<typeof competitionOutput>;
export const competitorIdOutput = z.strictObject({ id: z.uuid() });
