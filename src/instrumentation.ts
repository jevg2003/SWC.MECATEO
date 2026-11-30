import type { PgBoss } from "pg-boss";

declare global {
  var __boss: Promise<PgBoss> | undefined;
}

/** Runs once per server start. The globalThis guard keeps one pg-boss across dev hot reloads. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // No database configured (e.g. `next build`, Vercel previews): skip background jobs.
  if (!process.env.DATABASE_URL) return;
  await import("@/lib/zod-config");
  const { startBoss } = await import("@/server/jobs/boss");
  const { getEnv } = await import("@/server/env");
  globalThis.__boss ??= startBoss(getEnv().DATABASE_URL);
  await globalThis.__boss;
}
