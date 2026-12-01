import { newsSettingsOf } from "@/core/company/profile";
import { buildNewsSettingsTermGroups } from "@/core/news/settings";
import { readFlags } from "@/infrastructure/flags";
import { createFetcher } from "@/infrastructure/http/fetcher";
import { handleChat, type ChatDeps } from "@/infrastructure/ai/handle-chat";
import { resolveModel } from "@/infrastructure/ai/model";
import { createCoffeeTools } from "@/infrastructure/ai/tools";
import { loadNews } from "@/infrastructure/sources/rss/service";
import { embed } from "../rag/embed";
import { resolveActor, type Actor } from "../context";
import type { Db } from "../db/client";
import { companiesOf } from "../db/company-profile-repository";
import type { EndpointDeps } from "../http/define-endpoint";
import { isAllowedOrigin } from "../http/origin";

const FEED_TIMEOUT_MS = 12_000;

export interface ChatRouteDeps extends EndpointDeps {
  db: Db;
  resolve: ChatDeps["resolve"];
}

async function defaultDeps(): Promise<ChatRouteDeps> {
  const [{ getEnv }, { findRegisteredUser }, { getDb }] = await Promise.all([import("../env"), import("../users"), import("../db/client")]);
  return { env: getEnv(), findUserByEmail: findRegisteredUser, db: getDb(), resolve: () => resolveModel(process.env) };
}

/** POST /api/chat: same origin and identity checks as `defineEndpoint`; the answer is a stream, so it cannot use it. */
export function chatRoute(deps?: ChatRouteDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    const { env, findUserByEmail, db, resolve } = deps ?? (await defaultDeps());
    if (!isAllowedOrigin(request, env.APP_ORIGIN)) return Response.json({ error: "Origen no permitido" }, { status: 403 });

    const profileOf = async (actor: Actor) => (await companiesOf(db, actor.email)).find((company) => company.id === actor.companyId)!;

    return handleChat(request, {
      actor: (incoming) => resolveActor(incoming.headers, env, findUserByEmail),
      company: profileOf,
      resolve,
      tools: (actor) =>
        createCoffeeTools(actor, {
          db,
          now: () => new Date(),
          embed,
          news: async (limit) =>
            loadNews({
              fetcher: createFetcher({ timeoutMs: FEED_TIMEOUT_MS, retryDelayMs: 0 }),
              now: new Date(),
              flags: readFlags(),
              limit,
              termGroups: buildNewsSettingsTermGroups(newsSettingsOf((await profileOf(actor)).newsTerms)),
            }),
        }),
    });
  };
}
