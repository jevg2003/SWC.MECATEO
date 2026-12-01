import { resolveActor } from "../context";
import type { EndpointDeps } from "./define-endpoint";

/** Guard for the routes not built with `defineEndpoint`: null when the person is a member of the company they ask for. */
export async function requireRegistered(request: Request, deps?: EndpointDeps): Promise<Response | null> {
  const { env, findUserByEmail } = deps ?? {
    env: (await import("../env")).getEnv(),
    findUserByEmail: (await import("../users")).findRegisteredUser,
  };
  const who = await resolveActor(request.headers, env, findUserByEmail);
  if (who.type === "actor") return null;
  const { status, code, message } = who.denial;
  return Response.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });
}
