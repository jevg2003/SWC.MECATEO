import { z } from "zod";
import { ACCESS_EMAIL_HEADER } from "@/lib/access-handler";
import type { Env } from "./env";

export const roleSchema = z.enum(["ADMIN", "USER"]);
export type Role = z.infer<typeof roleSchema>;

export interface AppUser {
  email: string;
  role: Role;
  active: boolean;
  /** USER designated to load the daily FNC/KC price (DEC-11). */
  loadsDailyPrice: boolean;
}
export interface Actor {
  email: string;
  role: Role;
  loadsDailyPrice: boolean;
}

export type ActorResult = { type: "anonymous" } | { type: "pending" } | { type: "actor"; actor: Actor };

export type FindUserByEmail = (email: string) => Promise<AppUser | null>;

/**
 * Identity comes only from `x-access-email`, which the proxy sets after verifying the Access JWT
 * and always strips from incoming requests. `DEV_ACCESS_EMAIL` is already undefined outside
 * NODE_ENV=development (see env.ts).
 */
export async function resolveActor(headers: Headers, env: Env, findUserByEmail: FindUserByEmail): Promise<ActorResult> {
  const email = headers.get(ACCESS_EMAIL_HEADER) ?? env.DEV_ACCESS_EMAIL;
  if (!email) return { type: "anonymous" };
  const user = await findUserByEmail(email);
  if (!user?.active) return { type: "pending" };
  return { type: "actor", actor: { email: user.email, role: user.role, loadsDailyPrice: user.loadsDailyPrice } };
}
