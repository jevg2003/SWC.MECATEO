import { z } from "zod";
import { floatingToBogotaIso } from "@/core/time/bogota";
import type { TrmRateInput } from "../../db/trm-repository";

/** Official TRM of the dashboard (DEC-06, DEC-12): Superintendencia Financiera via datos.gov.co, CC BY-SA 4.0. */
export const TRM_DATASET_URL = "https://www.datos.gov.co/resource/32sa-8pi3.json";

const floatingDate = z.string().transform((value, ctx) => {
  const iso = floatingToBogotaIso(value);
  if (!iso) {
    ctx.addIssue({ code: "custom", message: "Fecha no válida" });
    return z.NEVER;
  }
  return iso.slice(0, 10);
});

const rawRowSchema = z.looseObject({
  valor: z.string().regex(/^\d+(\.\d+)?$/),
  vigenciadesde: floatingDate,
  vigenciahasta: floatingDate.optional(),
});

/** Maps the raw payload to rates; invalid rows are counted, never stored. */
export function parseTrmRows(payload: unknown): { rates: TrmRateInput[]; rejected: number } {
  if (!Array.isArray(payload)) return { rates: [], rejected: 1 };
  const rates: TrmRateInput[] = [];
  for (const item of payload) {
    const row = rawRowSchema.safeParse(item);
    if (row.success) rates.push({ validFrom: row.data.vigenciadesde, validTo: row.data.vigenciahasta ?? null, value: row.data.valor });
  }
  return { rates, rejected: payload.length - rates.length };
}

/** Latest `limit` ranges from the public dataset. */
export async function fetchTrmRows(limit = 120): Promise<unknown> {
  const params = new URLSearchParams({ $order: "vigenciadesde DESC", $limit: String(limit) });
  const response = await fetch(`${TRM_DATASET_URL}?${params}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`datos.gov.co answered ${response.status} for the TRM`);
  return response.json();
}
