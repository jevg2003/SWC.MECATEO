import { z } from "zod";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_TYPES: Record<string, string> = { pdf: "application/pdf", txt: "text/plain", md: "text/markdown" };

export const audienceSchema = z.enum(["ADMIN", "ALL"]);
export type Audience = z.infer<typeof audienceSchema>;

/** Query of the upload: the body is the raw file. Publishing for everyone is always explicit. */
export const uploadQuerySchema = z.object({
  name: z.string().trim().min(1).max(200),
  audience: audienceSchema.default("ADMIN"),
});

export const documentSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  audience: audienceSchema,
  status: z.enum(["pending", "ready", "failed"]),
  error: z.string().nullable(),
  createdAt: z.string(),
});
export type DocumentSummary = z.infer<typeof documentSchema>;

export const listDocumentsInput = z.object({});
export const listDocumentsOutput = z.object({ documents: z.array(documentSchema) });
export const setAudienceInput = z.object({ id: z.uuid(), audience: audienceSchema });
export const deleteDocumentInput = z.object({ id: z.uuid() });
export const documentIdOutput = z.object({ id: z.uuid() });
