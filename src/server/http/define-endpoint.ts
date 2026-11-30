import "@/lib/zod-config";
import { z } from "zod";
import { AppError, type ErrorCode } from "@/contracts/shared/errors";
import { resolveActor, type Actor, type FindUserByEmail, type Role } from "../context";
import { getEnv, type Env } from "../env";
import { isAllowedOrigin } from "./origin";

export interface EndpointSpec<I extends z.ZodType, O extends Partial<Record<Role, z.ZodType>>> {
  name: string;
  roles: readonly Role[];
  input: I;
  /** Whitelist per role. A role without a schema gets 403. */
  output: O;
  handler: (args: { input: z.infer<I>; actor: Actor }) => unknown;
}

export interface EndpointDeps {
  env: Env;
  findUserByEmail: FindUserByEmail;
}

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, code: string, message: string, extra?: object) =>
  Response.json({ code, message, ...extra }, { status, headers: NO_STORE });

async function readInput(request: Request): Promise<unknown> {
  if (request.method === "GET" || request.method === "HEAD") return Object.fromEntries(new URL(request.url).searchParams);
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data") || type.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(await request.formData());
  }
  return request.json();
}

const ERROR_STATUS: Record<ErrorCode, number> = { FORBIDDEN: 403, LAST_ADMIN: 409, NOT_FOUND: 404, CONFLICT: 409 };

async function defaultDeps(): Promise<EndpointDeps> {
  const { findRegisteredUser } = await import("../users");
  return { env: getEnv(), findUserByEmail: findRegisteredUser };
}

/** Route handler with origin check, identity, role, input validation and per-role output whitelist (plan §6.4). */
export function defineEndpoint<I extends z.ZodType, O extends Partial<Record<Role, z.ZodType>>>(
  spec: EndpointSpec<I, O>,
  deps?: EndpointDeps,
): (request: Request) => Promise<Response> {
  return async (request) => {
    let role: Role | undefined;
    try {
      const { env, findUserByEmail } = deps ?? (await defaultDeps());
      if (!isAllowedOrigin(request, env.APP_ORIGIN)) return fail(403, "FORBIDDEN", "Origen no permitido");

      const who = await resolveActor(request.headers, env, findUserByEmail);
      if (who.type === "anonymous") return fail(401, "UNAUTHENTICATED", "Sesión requerida");
      if (who.type === "pending") return fail(403, "PENDING_REGISTRATION", "Pendiente de alta");
      role = who.actor.role;
      const outputSchema = spec.output[role];
      if (!spec.roles.includes(who.actor.role) || !outputSchema) return fail(403, "FORBIDDEN", "Sin permiso");

      const raw = await readInput(request).catch(() => undefined);
      const parsed = spec.input.safeParse(raw);
      if (!parsed.success) {
        return fail(400, "INVALID_INPUT", "Datos no válidos", { fields: z.flattenError(parsed.error).fieldErrors });
      }

      const result = await spec.handler({ input: parsed.data, actor: who.actor });
      // parse, not safeParse: an undeclared key is a bug and must never reach the client.
      return Response.json(outputSchema.parse(result), { headers: NO_STORE });
    } catch (error) {
      if (error instanceof AppError) {
        const detail = error.detail && role === "ADMIN" ? { detail: error.detail } : undefined;
        return fail(ERROR_STATUS[error.code], error.code, error.message, detail);
      }
      console.error(`[endpoint ${spec.name}]`, error);
      return fail(500, "INTERNAL", "Error interno");
    }
  };
}
