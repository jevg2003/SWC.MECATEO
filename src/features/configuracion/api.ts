import type { z } from "zod";
import { catalogOutput, codeOutput, companyTypesOutput, yieldVersionOutput, type Catalog } from "@/contracts/catalog";
import { documentIdOutput, listDocumentsOutput, type Audience } from "@/contracts/documents";
import { listMembersOutput, memberOutput, type InviteMemberInput, type SetMemberActiveInput } from "@/contracts/members";
import { saveSettingOutput, settingsOutput, type SaveSettingInput, type SettingsSnapshot } from "@/contracts/settings";
import { errorBodySchema } from "@/contracts/shared/errors";
import { ApiError } from "@/features/mercado/api";
import { companyHeaders } from "@/lib/company-header";

// shortcut: same shape as the private fetchJson of features/mercado/api.ts; move both to src/lib when a third caller appears.
async function fetchJson<S extends z.ZodType>(url: string, schema: S, method = "GET", body?: unknown): Promise<z.infer<S>> {
  // A file travels as the raw body; everything else as JSON.
  const file = body instanceof Blob;
  const headers = { "content-type": file ? "application/octet-stream" : "application/json", ...companyHeaders() };
  const response = await fetch(url, { method, headers, body: file ? body : body === undefined ? undefined : JSON.stringify(body) });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorBodySchema.safeParse(json);
    if (!error.success) throw new ApiError(response.status, "INTERNAL", "Error interno");
    // Invalid input carries the schema messages: show those instead of the generic one.
    const detail = Object.values(error.data.fields ?? {}).flat().join(". ");
    throw new ApiError(response.status, error.data.code, detail || error.data.message, error.data.fields);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError(response.status, "INVALID_RESPONSE", "Respuesta no válida del servidor");
  return parsed.data;
}

export const fetchSettings = (): Promise<SettingsSnapshot> => fetchJson("/api/settings", settingsOutput);
export const postSetting = (input: SaveSettingInput) => fetchJson("/api/settings", saveSettingOutput, "POST", input);

export const fetchCatalog = (): Promise<Catalog> => fetchJson("/api/catalog", catalogOutput);
export const writeCatalog = (path: "types" | "units", method: "POST" | "PATCH" | "DELETE", body: unknown) =>
  fetchJson(`/api/catalog/${path}`, codeOutput, method, body);
export const postCompanyTypes = (codes: string[]) => fetchJson("/api/catalog/company-types", companyTypesOutput, "POST", { codes });
export const postYieldTable = (rows: unknown) => fetchJson("/api/catalog/yield-table", yieldVersionOutput, "POST", { rows });

export const fetchDocuments = () => fetchJson("/api/documents", listDocumentsOutput);
export const uploadDocument = (file: File, audience: Audience) =>
  fetchJson(`/api/documents?${new URLSearchParams({ name: file.name, audience })}`, documentIdOutput, "POST", file);
export const setDocumentAudience = (id: string, audience: Audience) => fetchJson("/api/documents", documentIdOutput, "PATCH", { id, audience });
export const removeDocument = (id: string) => fetchJson("/api/documents", documentIdOutput, "DELETE", { id });

export const fetchMembers = () => fetchJson("/api/members", listMembersOutput);
export const inviteMember = (input: InviteMemberInput) => fetchJson("/api/members", memberOutput, "POST", input);
export const setMemberActive = (input: SetMemberActiveInput) => fetchJson("/api/members", memberOutput, "PATCH", input);
