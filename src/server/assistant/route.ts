import { readFlags } from "@/infrastructure/flags";
import { handleChat, type ChatDeps } from "@/infrastructure/ai/handle-chat";
import { resolveModel } from "@/infrastructure/ai/model";
import { createCoffeeTools } from "@/infrastructure/ai/tools";
import { readNews } from "../news/news";
import { embed } from "../rag/embed";
import { resolveActor, type Actor } from "../context";
import type { Db } from "../db/client";
import { companiesOf } from "../db/company-profile-repository";
import type { EndpointDeps } from "../http/define-endpoint";
import { isAllowedOrigin } from "../http/origin";
import { rateLimiter } from "../rate-limit";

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
  // Every question costs money at the provider.
  const allow = rateLimiter(20, 5 * 60_000);
  return async (request) => {
    const { env, findUserByEmail, db, resolve } = deps ?? (await defaultDeps());
    if (!isAllowedOrigin(request, env.APP_ORIGIN)) return Response.json({ error: "Origen no permitido" }, { status: 403 });

    const profileOf = async (actor: Actor) => (await companiesOf(db, actor.email)).find((company) => company.id === actor.companyId)!;

    return handleChat(request, {
      actor: async (incoming) => {
        const who = await resolveActor(incoming.headers, env, findUserByEmail);
        if (who.type === "denied" || allow(who.actor.email.toLowerCase())) return who;
        return { type: "denied", denial: { status: 429, code: "RATE_LIMITED", message: "Hay demasiadas consultas seguidas. Espere unos minutos y vuelva a intentarlo." } };
      },
      company: profileOf,
      resolve,
      tools: (actor) =>
        createCoffeeTools(actor, {
          db,
          now: () => new Date(),
          embed,
          news: (limit) => readNews(db, { flags: readFlags(), limit, now: new Date() }),
        }),
    });
  };
}
