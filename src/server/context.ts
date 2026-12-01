import { z } from "zod";
import type { CompanyId } from "@/contracts/shared/company";
import { ACCESS_EMAIL_HEADER } from "@/lib/access-handler";
import type { Env } from "./env";

export const roleSchema = z.enum(["ADMIN", "USER"]);
export type Role = z.infer<typeof roleSchema>;

/** Which company the person is working in. Never trusted: it only selects among their memberships. */
export const COMPANY_COOKIE = "swc-company";

/** An active membership of a company that is not archived. */
export interface Membership {
  companyId: CompanyId;
  role: Role;
  /** USER designated to load the daily FNC/KC price (DEC-11). */
  loadsDailyPrice: boolean;
}
export interface AppUser {
  email: string;
  active: boolean;
  memberships: Membership[];
}
export interface Actor extends Membership {
  email: string;
}

export interface Denial {
  status: 401 | 403;
  code: "UNAUTHENTICATED" | "PENDING_REGISTRATION" | "FORBIDDEN" | "COMPANY_REQUIRED";
  message: string;
}
export type ActorResult = { type: "denied"; denial: Denial } | { type: "actor"; actor: Actor };

export type FindUserByEmail = (email: string) => Promise<AppUser | null>;

const denied = (status: Denial["status"], code: Denial["code"], message: string): ActorResult => ({
  type: "denied",
  denial: { status, code, message },
});

function companyCookie(headers: Headers): string | undefined {
  const prefix = `${COMPANY_COOKIE}=`;
  const found = headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return found?.slice(prefix.length);
}

/**
 * Identity comes only from `x-access-email`, which the proxy sets after verifying the Access JWT
 * and always strips from incoming requests. `DEV_ACCESS_EMAIL` is already undefined outside
 * NODE_ENV=development (see env.ts). The company and the role come from the membership.
 */
export async function resolveActor(headers: Headers, env: Env, findUserByEmail: FindUserByEmail): Promise<ActorResult> {
  const email = headers.get(ACCESS_EMAIL_HEADER) ?? env.DEV_ACCESS_EMAIL;
  if (!email) return denied(401, "UNAUTHENTICATED", "Sesión requerida");
  const user = await findUserByEmail(email);
  if (!user?.active || user.memberships.length === 0) return denied(403, "PENDING_REGISTRATION", "Pendiente de alta");

  const wanted = companyCookie(headers);
  // A cookie for a company the person does not belong to never falls back to another one.
  const membership = wanted === undefined ? user.memberships[0] : user.memberships.find((m) => m.companyId === wanted);
  if (!membership) return denied(403, "FORBIDDEN", "Sin acceso a esta empresa");
  // shortcut: without a cookie and with several companies nobody is picked; the selector arrives with T-R5.
  if (wanted === undefined && user.memberships.length > 1) return denied(403, "COMPANY_REQUIRED", "Elija una empresa");
  return { type: "actor", actor: { email: user.email, ...membership } };
}
