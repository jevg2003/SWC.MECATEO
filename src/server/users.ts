import { getEnv } from "./env";
import { getDb, getPool, inTransaction } from "./db/client";
import { bootstrapAdmins, findAppUserByEmail } from "./db/app-user-repository";
import type { AppUser } from "./context";

let bootstrap: Promise<void> | undefined;

/** Applies BOOTSTRAP_ADMIN_EMAILS once per process; a failure is retried on the next request. */
function ensureBootstrap(): Promise<void> {
  bootstrap ??= inTransaction(getPool(), async ({ db }) => {
    const created = await bootstrapAdmins(db, getEnv().BOOTSTRAP_ADMIN_EMAILS);
    if (created > 0) console.log(`[users] bootstrap created ${created} ADMIN user(s)`);
  }).catch((error: unknown) => {
    bootstrap = undefined;
    throw error;
  });
  return bootstrap;
}

/** The lookup every request uses (endpoints and server components). */
export async function findRegisteredUser(email: string): Promise<AppUser | null> {
  await ensureBootstrap();
  return findAppUserByEmail(getDb(), email);
}
