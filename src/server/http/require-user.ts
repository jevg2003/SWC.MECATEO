import { resolveActor } from "../context";
import type { EndpointDeps } from "./define-endpoint";

/** Guard for the routes not built with `defineEndpoint`: null when the person is registered and active. */
export async function requireRegistered(request: Request, deps?: EndpointDeps): Promise<Response | null> {
  const { env, findUserByEmail } = deps ?? {
    env: (await import("../env")).getEnv(),
    findUserByEmail: (await import("../users")).findRegisteredUser,
  };
  const who = await resolveActor(request.headers, env, findUserByEmail);
  if (who.type === "actor") return null;
  const [status, code, message] = who.type === "anonymous" ? [401, "UNAUTHENTICATED", "Sesión requerida"] : [403, "PENDING_REGISTRATION", "Pendiente de alta"];
  return Response.json({ code, message }, { status: Number(status), headers: { "Cache-Control": "no-store" } });
}
