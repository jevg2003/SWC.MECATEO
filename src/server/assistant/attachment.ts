import { ATTACHMENT_TYPES, MAX_NAME_CHARS, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENT_CHARS, extractedSchema } from "@/contracts/assistant";
import { resolveActor } from "../context";
import { fail, NO_STORE, type EndpointDeps } from "../http/define-endpoint";
import { isAllowedOrigin } from "../http/origin";
import { rateLimiter } from "../rate-limit";
import { DocumentError, extractText } from "../rag/extract";

export interface AttachmentDeps extends EndpointDeps {
  extract?: typeof extractText;
}

async function defaultDeps(): Promise<AttachmentDeps> {
  const [{ getEnv }, { findRegisteredUser }] = await Promise.all([import("../env"), import("../users")]);
  return { env: getEnv(), findUserByEmail: findRegisteredUser };
}

/** The body up to the limit, or null. The declared length is checked first but never trusted alone. */
async function readCapped(request: Request): Promise<Buffer | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > MAX_ATTACHMENT_BYTES) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/**
 * POST /api/assistant/attachment?name= with the raw file as the body. Any signed-in member may use it: it reads the
 * text once and returns it. The file is never saved, indexed or shared with the company.
 */
export function attachmentRoute(deps?: AttachmentDeps): (request: Request) => Promise<Response> {
  // One PDF at a time shares a queue with document indexing: keep a single person from filling it.
  const allow = rateLimiter(8, 5 * 60_000);
  return async (request) => {
    try {
      const { env, findUserByEmail, extract = extractText } = deps ?? (await defaultDeps());
      if (!isAllowedOrigin(request, env.APP_ORIGIN)) return fail(403, "FORBIDDEN", "Origen no permitido");
      const who = await resolveActor(request.headers, env, findUserByEmail);
      if (who.type === "denied") return fail(who.denial.status, who.denial.code, who.denial.message);
      if (!allow(who.actor.email.toLowerCase())) return fail(429, "RATE_LIMITED", "Hay demasiadas consultas seguidas. Espere unos minutos y vuelva a intentarlo.");

      const declared = Number(request.headers.get("content-length") ?? Number.NaN);
      if (!Number.isInteger(declared) || declared < 0) return fail(411, "LENGTH_REQUIRED", "Envíe un archivo con su tamaño.");
      if (declared > MAX_ATTACHMENT_BYTES) return fail(413, "TOO_LARGE", "El archivo supera 5 MB.");

      const name = (new URL(request.url).searchParams.get("name") ?? "").trim();
      if (name.length > MAX_NAME_CHARS) return fail(400, "INVALID_INPUT", `El nombre del archivo supera ${MAX_NAME_CHARS} caracteres.`);
      const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
      const mime = Object.hasOwn(ATTACHMENT_TYPES, extension) ? ATTACHMENT_TYPES[extension] : undefined;
      if (!name || !mime) return fail(415, "UNSUPPORTED_TYPE", "Solo se admiten archivos PDF, TXT y Markdown.");

      const bytes = await readCapped(request);
      if (!bytes) return fail(413, "TOO_LARGE", "El archivo supera 5 MB.");
      if (bytes.length === 0) return fail(400, "INVALID_INPUT", "El archivo está vacío.");

      const text = await extract(mime, bytes, { truncate: true });
      const truncated = text.length > MAX_ATTACHMENT_CHARS;
      return Response.json(extractedSchema.parse({ name, text: text.slice(0, MAX_ATTACHMENT_CHARS), truncated }), { headers: NO_STORE });
    } catch (error) {
      if (error instanceof DocumentError) return fail(422, "UNREADABLE", error.message);
      // No error object: it could quote the file's bytes.
      console.error(`[assistant.attachment] ${error instanceof Error ? error.name : "unknown error"}`);
      return fail(500, "INTERNAL", "Error interno");
    }
  };
}
