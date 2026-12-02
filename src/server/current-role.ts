import { headers } from "next/headers";
import type { Role } from "@/core/access/role";
import { resolveActor } from "./context";
import { getEnv } from "./env";
import { findRegisteredUser } from "./users";

/** Role of the person asking for this page. Fails closed to USER (no database, unknown or pending person, any error). */
export async function currentRole(): Promise<Role> {
  // Read the request first: it makes the page render per request, so the role is never baked in at build time.
  const requestHeaders = await headers();
  if (!process.env.DATABASE_URL) return "USER";
  try {
    const result = await resolveActor(requestHeaders, getEnv(), findRegisteredUser);
    return result.type === "actor" ? result.actor.role : "USER";
  } catch {
    return "USER";
  }
}
