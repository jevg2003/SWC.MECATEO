import { createHash } from "node:crypto";
import { and, cosineDistance, desc, eq } from "drizzle-orm";
import type { Audience, DocumentSummary } from "@/contracts/documents";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import { document, documentChunk } from "../db/schema";
import { EMBEDDING_MODEL, type Embed } from "./embed";
import { chunkText, DocumentError, extractText } from "./extract";

/** Runs a use case in one transaction. Tests pass the rolled-back transaction of the test. */
export type Run = <T>(work: (db: Db) => Promise<T>) => Promise<T>;

const summary = {
  id: document.id,
  title: document.title,
  audience: document.audience,
  status: document.status,
  error: document.error,
  createdAt: document.createdAt,
};
const toSummary = <T extends { createdAt: Date }>(row: T) => ({ ...row, createdAt: row.createdAt.toISOString() });
const owned = (companyId: CompanyId, id: string) => and(eq(document.companyId, companyId), eq(document.id, id));
const notFound = () => new AppError("NOT_FOUND", "El documento no existe");

export async function listDocuments(db: Db, companyId: CompanyId): Promise<{ documents: DocumentSummary[] }> {
  const rows = await db.select(summary).from(document).where(eq(document.companyId, companyId)).orderBy(desc(document.createdAt), document.title);
  return { documents: rows.map(toSummary) };
}

/** The document and its chunks change together. */
export async function setAudience(db: Db, companyId: CompanyId, id: string, audience: Audience): Promise<{ id: string }> {
  const [row] = await db.update(document).set({ audience }).where(owned(companyId, id)).returning({ id: document.id });
  if (!row) throw notFound();
  await db.update(documentChunk).set({ audience }).where(eq(documentChunk.documentId, id));
  return row;
}

export async function deleteDocument(db: Db, companyId: CompanyId, id: string): Promise<{ id: string }> {
  const [row] = await db.delete(document).where(owned(companyId, id)).returning({ id: document.id });
  if (!row) throw notFound();
  return row;
}

/** Idempotent by content: the same file twice in a company is one document, with the audience chosen last. */
export async function saveDocument(
  db: Db,
  actor: Actor,
  file: { title: string; mime: string; bytes: Buffer; audience: Audience },
): Promise<{ id: string; needsIngest: boolean }> {
  const sha256 = createHash("sha256").update(file.bytes).digest("hex");
  const [created] = await db
    .insert(document)
    .values({ companyId: actor.companyId, audience: file.audience, title: file.title, mime: file.mime, sha256, content: file.bytes, createdBy: actor.email })
    .onConflictDoNothing()
    .returning({ id: document.id });
  if (created) return { id: created.id, needsIngest: true };

  const [existing] = await db
    .select({ id: document.id, status: document.status })
    .from(document)
    .where(and(eq(document.companyId, actor.companyId), eq(document.sha256, sha256)));
  await setAudience(db, actor.companyId, existing!.id, file.audience);
  return { id: existing!.id, needsIngest: existing!.status !== "ready" };
}

/** Job body. Safe to repeat: the chunks of a document are replaced in one transaction. */
export async function ingestDocument(run: Run, id: string, embed: Embed): Promise<void> {
  const [row] = await run((db) => db.select({ mime: document.mime, content: document.content, status: document.status }).from(document).where(eq(document.id, id)));
  if (!row || row.status === "ready") return;
  const fail = (error: string) => run((db) => db.update(document).set({ status: "failed", error }).where(eq(document.id, id)));

  try {
    const chunks = chunkText(await extractText(row.mime, row.content));
    const embeddings = await embed(chunks, "passage");
    await run(async (db) => {
      // Locked and read again: it may have been deleted or republished while the model was working.
      const [current] = await db.select({ companyId: document.companyId, audience: document.audience }).from(document).where(eq(document.id, id)).for("update");
      if (!current) return;
      await db.delete(documentChunk).where(eq(documentChunk.documentId, id));
      await db.insert(documentChunk).values(
        chunks.map((text, ordinal) => ({ documentId: id, ...current, ordinal, text, embedding: embeddings[ordinal]!, model: EMBEDDING_MODEL })),
      );
      await db.update(document).set({ status: "ready", error: null }).where(eq(document.id, id));
    });
  } catch (error) {
    if (error instanceof DocumentError) {
      await fail(error.message);
      return;
    }
    await fail("No se pudo procesar el documento.");
    throw error;
  }
}

export interface Passage {
  title: string;
  uploadedAt: Date;
  text: string;
}

/**
 * The passages closest to the question. Company and audience are filtered in SQL from the server's actor;
 * the search is exact, so the filter never shrinks the result after ranking.
 */
export async function searchDocuments(db: Db, actor: Pick<Actor, "companyId" | "role">, query: string, limit: number, embed: Embed): Promise<Passage[]> {
  const visible = and(eq(documentChunk.companyId, actor.companyId), actor.role === "ADMIN" ? undefined : eq(documentChunk.audience, "ALL"));
  // Nothing to search: do not load the model.
  const [any] = await db.select({ id: documentChunk.id }).from(documentChunk).where(visible).limit(1);
  if (!any) return [];
  const [vector] = await embed([query], "query");
  return db
    .select({ title: document.title, uploadedAt: document.createdAt, text: documentChunk.text })
    .from(documentChunk)
    .innerJoin(document, eq(document.id, documentChunk.documentId))
    .where(visible)
    .orderBy(cosineDistance(documentChunk.embedding, vector!))
    .limit(limit);
}
