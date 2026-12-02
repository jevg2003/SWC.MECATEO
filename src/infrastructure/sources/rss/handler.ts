import { z } from "zod";
import { termGroupSchema } from "@/core/news/settings";
import { NEWS_SOURCE_IDS, type NewsSourceId } from "./feeds";
import type { NewsResponse } from "./service";

/** The answer is for a registered person: the browser and CDNs never keep it. */
export const NEWS_CACHE_CONTROL = "private, no-store";

/** The request body is a few KB of term groups; anything larger is not ours. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * The only inputs a client can send: an optional feed id from the closed list and a limit. `termGroups` is
 * accepted and not used: the browser matches the headlines itself. Strict on purpose: `url` is rejected.
 */
export const newsRequestSchema = z.strictObject({
  feed: z.enum(NEWS_SOURCE_IDS).optional(),
  limit: z.number().int().min(1).max(300).default(150),
  termGroups: z.array(termGroupSchema).min(1).max(8).optional(),
});

export interface NewsHandlerDeps {
  /** Reads the stored headlines. */
  load: (query: { feed?: NewsSourceId; limit: number }) => Promise<NewsResponse>;
}

const badRequest = (message: string) =>
  Response.json({ error: message }, { status: 400, headers: { "Cache-Control": "no-store" } });

export async function handleNewsRequest(request: Request, { load }: NewsHandlerDeps): Promise<Response> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return Response.json({ error: "La solicitud es demasiado grande." }, { status: 413, headers: { "Cache-Control": "no-store" } });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return badRequest("La solicitud no es válida.");
  }
  const query = newsRequestSchema.safeParse(json);
  if (!query.success) return badRequest("Parámetros no válidos. Solo se acepta `feed` (de la lista), `limit` (1 a 300) y `termGroups`.");

  const body = await load({ feed: query.data.feed, limit: query.data.limit });
  return Response.json(body, { headers: { "Cache-Control": NEWS_CACHE_CONTROL } });
}
