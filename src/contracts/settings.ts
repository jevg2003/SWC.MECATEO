import { z } from "zod";
import { frSchema } from "@/core/catalog/yield-table";

/** FNC source (11 DEC-06): automatic PDF capture stays off without the written authorization. */
export const fncSourceSchema = z
  .strictObject({
    mode: z.enum(["manual", "pdf_auto"]).default("manual"),
    writtenAuthorization: z
      .strictObject({
        date: z.iso.date({ error: "Indique la fecha de la autorización" }),
        reference: z.string().trim().min(1, { error: "Indique la referencia de la autorización" }),
      })
      .nullable()
      .default(null),
    variationWarningPct: z.number({ error: "Ingrese un porcentaje" }).positive({ error: "El porcentaje debe ser mayor que 0" }).default(5),
  })
  .refine((s) => s.mode === "manual" || s.writtenAuthorization !== null, {
    path: ["mode"],
    error: "La captura automática exige la autorización escrita de la FNC",
  });

/** User band grid (11 DEC-05). Band values are integers, not money text (plan §6.2, rule 3). */
export const bandSettingsSchema = z.strictObject({
  stepCopCarga: z
    .number({ error: "Ingrese el paso de la banda" })
    .int({ error: "El paso debe ser un número entero" })
    .positive({ error: "El paso debe ser mayor que 0" })
    .default(50_000),
  publishedFr: z
    .array(z.number({ error: "Factor no válido" }).int({ error: "Los factores publicados son enteros" }).min(80, { error: "El factor va de 80 a 130" }).max(130, { error: "El factor va de 80 a 130" }))
    .min(1, { error: "Publique al menos un factor" })
    .default([94]),
  /** America/Bogota. */
  snapshotTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Hora en formato HH:MM" }).default("17:00"),
});

const probability = z.number({ error: "Ingrese un número entre 0 y 1" }).min(0, { error: "Entre 0 y 1" }).max(1, { error: "Entre 0 y 1" });

/** Alert thresholds (11 DEC-01). */
export const alertThresholdsSchema = z
  .strictObject({
    defaultHorizonDays: z.union([z.literal(30), z.literal(60)], { error: "El horizonte es 30 o 60 días" }).default(30),
    neutralZoneLow: probability.default(0.4),
    neutralZoneHigh: probability.default(0.6),
  })
  .refine((s) => s.neutralZoneLow < s.neutralZoneHigh, { path: ["neutralZoneHigh"], error: "El límite superior debe ser mayor que el inferior" });

/** FR used when an operation has none (11 DEC-03). */
export const yieldBaseSchema = z.strictObject({ baseFr: frSchema.default("94") });

export const SETTING_SCHEMAS = {
  "market.sources": fncSourceSchema,
  "pricing.band": bandSettingsSchema,
  "alerts.thresholds": alertThresholdsSchema,
  "yield.base": yieldBaseSchema,
} as const;
export type SettingKey = keyof typeof SETTING_SCHEMAS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTING_SCHEMAS)[K]>;
export const settingKeySchema = z.enum(["market.sources", "pricing.band", "alerts.thresholds", "yield.base"]);

export const saveSettingInput = z.discriminatedUnion("key", [
  z.strictObject({ key: z.literal("market.sources"), value: fncSourceSchema }),
  z.strictObject({ key: z.literal("pricing.band"), value: bandSettingsSchema }),
  z.strictObject({ key: z.literal("alerts.thresholds"), value: alertThresholdsSchema }),
  z.strictObject({ key: z.literal("yield.base"), value: yieldBaseSchema }),
]);
export type SaveSettingInput = z.infer<typeof saveSettingInput>;

export const settingsInput = z.strictObject({});

export const settingsOutput = z.strictObject({
  values: z.strictObject(SETTING_SCHEMAS),
  /** Newest first; nothing is ever overwritten. */
  history: z.array(
    z.strictObject({ key: z.string(), value: z.unknown(), editedBy: z.string().nullable(), validFrom: z.iso.datetime() }),
  ),
});
export type SettingsSnapshot = z.infer<typeof settingsOutput>;

export const saveSettingOutput = z.strictObject({ key: settingKeySchema });
