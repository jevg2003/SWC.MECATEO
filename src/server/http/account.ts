import type { AppUser } from "../context";
import { isPlatformOperator, requestEmail } from "../context";
import type { Env } from "../env";
import { fail } from "./define-endpoint";
import { isAllowedOrigin } from "./origin";

export interface Account {
  email: string;
  isOperator: boolean;
  user: AppUser | null;
}

export interface AccountDeps {
  env: Env;
  findUserByEmail: (email: string) => Promise<AppUser | null>;
}

/**
 * Guard of the routes that work before (or without) an active company: origin, identity and registration.
 * A person passes when registered and active, or when a platform operator who is not registered yet.
 */
export async function requireAccount(request: Request, { env, findUserByEmail }: AccountDeps): Promise<Account | Response> {
  if (!isAllowedOrigin(request, env.APP_ORIGIN)) return fail(403, "FORBIDDEN", "Origen no permitido");
  const email = requestEmail(request.headers, env);
  if (!email) return fail(401, "UNAUTHENTICATED", "Sesión requerida");
  const user = await findUserByEmail(email);
  const isOperator = isPlatformOperator(env, email);
  if (user ? !user.active : !isOperator) return fail(403, "PENDING_REGISTRATION", "Pendiente de alta");
  return { email: user?.email ?? email, isOperator, user };
}
