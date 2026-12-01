import { z } from "zod";

/** What the assistant may read in one conversation: the data of some screens and the company documents. */
export const SCOPE_PAGES = ["mercado", "precio", "operaciones", "competencia", "entorno"] as const;
export type ScopePage = (typeof SCOPE_PAGES)[number];

export const PAGE_LABELS: Record<ScopePage, string> = {
  mercado: "Mercado",
  precio: "Precio máximo",
  operaciones: "Operaciones",
  competencia: "Competencia",
  entorno: "Avisos y noticias",
};

export const scopeSchema = z.object({
  /** Search the uploaded company documents. */
  documents: z.boolean().default(true),
  /** Screens whose data the assistant may query. Absent: all of them. */
  pages: z.array(z.enum(SCOPE_PAGES)).max(SCOPE_PAGES.length).optional(),
});
export type Scope = z.infer<typeof scopeSchema>;

export const MAX_ATTACHMENTS = 3;
/** Characters of one attached file that reach the model. */
export const MAX_ATTACHMENT_CHARS = 40_000;
export const ATTACHMENT_TYPES: Record<string, string> = { pdf: "application/pdf", txt: "text/plain", md: "text/markdown" };
export const MAX_NAME_CHARS = 120;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** A file attached to the next questions. The text is read once and lives only in the browser and in the request. */
export const attachmentSchema = z.object({ name: z.string().trim().min(1).max(MAX_NAME_CHARS), text: z.string().min(1).max(MAX_ATTACHMENT_CHARS) });
export type Attachment = z.infer<typeof attachmentSchema>;

export const extractedSchema = z.object({ name: z.string(), text: z.string(), truncated: z.boolean() });
export type Extracted = z.infer<typeof extractedSchema>;
