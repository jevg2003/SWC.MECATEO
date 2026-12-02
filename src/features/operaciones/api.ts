import {
  comparisonOutput,
  importConfirmOutput,
  importPreviewOutput,
  listOperationsOutput,
  savedOperationOutput,
  voidedOperationOutput,
  type ImportPreview,
  type OperationInput,
} from "@/contracts/operations";
import { errorBodySchema } from "@/contracts/shared/errors";
import { ApiError, fetchJson } from "@/features/mercado/api";
import { companyHeaders } from "@/lib/company-header";

const body = (value: unknown) => JSON.stringify(value);

export const fetchOperations = (page: number) => fetchJson(`/api/operations?page=${page}`, listOperationsOutput);
export const fetchComparison = (query: Record<string, string>) => fetchJson(`/api/operations/comparison?${new URLSearchParams(query)}`, comparisonOutput);
export const createOperation = (input: OperationInput) => fetchJson("/api/operations", savedOperationOutput, { method: "POST", body: body(input) });
export const updateOperation = (id: number, input: OperationInput) =>
  fetchJson("/api/operations", savedOperationOutput, { method: "PATCH", body: body({ id, ...input }) });
export const voidOperation = (id: number, reason: string) =>
  fetchJson("/api/operations/void", voidedOperationOutput, { method: "POST", body: body({ id, reason }) });
export const confirmImport = (batchId: string) =>
  fetchJson("/api/operations/import/confirm", importConfirmOutput, { method: "POST", body: body({ batchId }) });

/** Multipart: the browser sets the content type, so this does not go through `fetchJson`. */
export async function previewImport(file: File): Promise<ImportPreview> {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch("/api/operations/import/preview", { method: "POST", headers: companyHeaders(), body: form });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorBodySchema.safeParse(json);
    if (!error.success) throw new ApiError(response.status, "INTERNAL", "Error interno");
    const detail = Object.values(error.data.fields ?? {})
      .flat()
      .join(". ");
    throw new ApiError(response.status, error.data.code, detail || error.data.message);
  }
  return importPreviewOutput.parse(json);
}
