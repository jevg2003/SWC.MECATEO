import {
  deleteDocumentInput,
  DOCUMENT_TYPES,
  documentIdOutput,
  listDocumentsInput,
  listDocumentsOutput,
  MAX_DOCUMENT_BYTES,
  setAudienceInput,
  uploadQuerySchema,
} from "@/contracts/documents";
import { resolveActor, type Actor } from "../context";
import { fail, NO_STORE, type EndpointDeps, type EndpointSpec } from "../http/define-endpoint";
import { isAllowedOrigin } from "../http/origin";
import { deleteDocument, listDocuments, saveDocument, setAudience, type Run } from "./documents";

const transactional: Run = async (work) => {
  const { getPool, inTransaction } = await import("../db/client");
  return inTransaction(getPool(), (tx) => work(tx.db));
};

/** List, publish and delete. Administrator only: a User gets 403 and has no output schema. */
export function documentEndpoints(run: Run = transactional) {
  const roles = ["ADMIN"] as const;
  return {
    list: {
      name: "documents.list",
      roles,
      input: listDocumentsInput,
      output: { ADMIN: listDocumentsOutput },
      handler: ({ actor }) => run((db) => listDocuments(db, actor.companyId)),
    } satisfies EndpointSpec<typeof listDocumentsInput, { ADMIN: typeof listDocumentsOutput }>,
    audience: {
      name: "documents.audience",
      roles,
      input: setAudienceInput,
      output: { ADMIN: documentIdOutput },
      handler: ({ input, actor }) => run((db) => setAudience(db, actor.companyId, input.id, input.audience)),
    } satisfies EndpointSpec<typeof setAudienceInput, { ADMIN: typeof documentIdOutput }>,
    remove: {
      name: "documents.delete",
      roles,
      input: deleteDocumentInput,
      output: { ADMIN: documentIdOutput },
      handler: ({ input, actor }) => run((db) => deleteDocument(db, actor.companyId, input.id)),
    } satisfies EndpointSpec<typeof deleteDocumentInput, { ADMIN: typeof documentIdOutput }>,
  };
}

export interface UploadDeps extends EndpointDeps {
  run: Run;
  enqueue(documentId: string): Promise<void>;
}

async function defaultDeps(): Promise<UploadDeps> {
  const [{ getEnv }, { findRegisteredUser }, { getBoss }, { RAG_INGEST_QUEUE }] = await Promise.all([
    import("../env"),
    import("../users"),
    import("../jobs/boss"),
    import("../jobs/queues"),
  ]);
  return {
    env: getEnv(),
    findUserByEmail: findRegisteredUser,
    run: transactional,
    enqueue: async (documentId) => {
      await (await getBoss()).send(RAG_INGEST_QUEUE, { documentId }, { singletonKey: documentId });
    },
  };
}

const tooBig = () => fail(413, "TOO_LARGE", `El archivo supera ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.`);

/** The body up to the limit, or null: the declared length is checked first, but never trusted alone. */
async function readCapped(request: Request): Promise<Buffer | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > MAX_DOCUMENT_BYTES) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/**
 * POST /api/documents?name=&audience= with the raw file as the body. `defineEndpoint` would read the whole body
 * first, so identity, role and size are checked here before a single byte is read (log L13).
 */
export function uploadRoute(deps?: UploadDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const { env, findUserByEmail, run, enqueue } = deps ?? (await defaultDeps());
      if (!isAllowedOrigin(request, env.APP_ORIGIN)) return fail(403, "FORBIDDEN", "Origen no permitido");
      const who = await resolveActor(request.headers, env, findUserByEmail);
      if (who.type === "denied") return fail(who.denial.status, who.denial.code, who.denial.message);
      const actor: Actor = who.actor;
      if (actor.role !== "ADMIN") return fail(403, "FORBIDDEN", "Sin permiso");

      const declared = Number(request.headers.get("content-length") ?? Number.NaN);
      if (!Number.isInteger(declared) || declared <= 0) return fail(411, "LENGTH_REQUIRED", "Envíe un archivo con su tamaño.");
      if (declared > MAX_DOCUMENT_BYTES) return tooBig();

      const query = uploadQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!query.success) return fail(400, "INVALID_INPUT", "Datos no válidos");
      const { name, audience } = query.data;
      const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
      // hasOwn: `x.constructor` must not find what every object inherits.
      const mime = Object.hasOwn(DOCUMENT_TYPES, extension) ? DOCUMENT_TYPES[extension] : undefined;
      if (!mime) return fail(415, "UNSUPPORTED_TYPE", "Solo se admiten archivos PDF, TXT y Markdown.");

      const bytes = await readCapped(request);
      if (!bytes) return tooBig();
      if (bytes.length === 0) return fail(400, "INVALID_INPUT", "El archivo está vacío.");

      const { id, needsIngest } = await run((db) => saveDocument(db, actor, { title: name, mime, bytes, audience }));
      // After the commit, so the job finds the row. Uploading the same file again re-queues it if this fails.
      if (needsIngest) await enqueue(id);
      return Response.json(documentIdOutput.parse({ id }), { headers: NO_STORE });
    } catch (error) {
      // No error object: a database error would quote the file's bytes.
      console.error(`[documents.upload] ${error instanceof Error ? error.name : "unknown error"}`);
      return fail(500, "INTERNAL", "Error interno");
    }
  };
}
