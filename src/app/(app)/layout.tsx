import { headers } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import type { Role } from "@/core/access/role";
import { PeriodoProvider } from "@/features/trm/periodo";
import { resolveActor } from "@/server/context";
import { getEnv } from "@/server/env";
import { findRegisteredUser } from "@/server/users";
import { AppProviders } from "./app-providers";

/**
 * The role that decides which menu items show. It fails closed to the User menu (no database, unknown or
 * pending person, any error): hiding an item is only navigation, every route checks the role on the server.
 */
async function menuRole(): Promise<Role> {
  // Read the request first: it makes every app page render per request, so the role is never baked in at build time.
  const requestHeaders = await headers();
  if (!process.env.DATABASE_URL) return "USER";
  try {
    const result = await resolveActor(requestHeaders, getEnv(), findRegisteredUser);
    return result.type === "actor" ? result.actor.role : "USER";
  } catch {
    return "USER";
  }
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const role = await menuRole();
  return (
    <AppProviders>
      <PeriodoProvider>
        <AppShell role={role}>{children}</AppShell>
      </PeriodoProvider>
    </AppProviders>
  );
}
