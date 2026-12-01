import type { z } from "zod";
import { errorBodySchema } from "@/contracts/shared/errors";
import { dailyQuotesOutput, marketSnapshotOutput, type DailyQuotesFormValues, type DailyQuotesResult, type MarketSnapshot } from "@/contracts/shared/market";
import { companyHeaders } from "@/lib/company-header";

/** A non-2xx answer of our API, with its closed code (for example PENDING_REGISTRATION). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Fetches JSON and validates it with the same schema the server used for its output. */
export async function fetchJson<S extends z.ZodType>(url: string, schema: S, init?: RequestInit): Promise<z.infer<S>> {
  const response = await fetch(url, { ...init, headers: { "content-type": "application/json", ...companyHeaders(), ...init?.headers } });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorBodySchema.safeParse(body);
    throw error.success
      ? new ApiError(response.status, error.data.code, error.data.message, error.data.fields)
      : new ApiError(response.status, "INTERNAL", "Error interno");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(response.status, "INVALID_RESPONSE", "Respuesta no válida del servidor");
  return parsed.data;
}

export const fetchMarket = (): Promise<MarketSnapshot> => fetchJson("/api/mercado", marketSnapshotOutput);

export const postDailyQuotes = (values: DailyQuotesFormValues): Promise<DailyQuotesResult> =>
  fetchJson("/api/quotes", dailyQuotesOutput, { method: "POST", body: JSON.stringify(values) });
