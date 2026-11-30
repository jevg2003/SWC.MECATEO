import { and, eq, sql } from "drizzle-orm";
import { AppError } from "@/contracts/shared/errors";
import type { AppUser } from "../context";
import type { Db } from "./client";
import { appUser } from "./schema";

const byEmail = (email: string) => sql`lower(${appUser.email}) = lower(${email})`;

export async function findAppUserByEmail(db: Db, email: string): Promise<AppUser | null> {
  const [row] = await db
    .select({ email: appUser.email, role: appUser.role, active: appUser.active, loadsDailyPrice: appUser.loadsDailyPrice })
    .from(appUser)
    .where(byEmail(email))
    .limit(1);
  return row ?? null;
}

const lockAdmins = (db: Db) => db.execute(sql`select pg_advisory_xact_lock(hashtext('app_user:admins'))`);

/**
 * Activates or deactivates a user. Invariant: at least one active ADMIN (DEC-11).
 * Call inside a transaction so the lock covers the check and the update.
 */
export async function setAppUserActive(db: Db, email: string, active: boolean): Promise<void> {
  await lockAdmins(db);
  const [target] = await db.select({ role: appUser.role, active: appUser.active }).from(appUser).where(byEmail(email));
  if (!target) throw new AppError("NOT_FOUND", "Usuario no registrado");
  if (!active && target.role === "ADMIN" && target.active) {
    const [others] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(appUser)
      .where(and(eq(appUser.role, "ADMIN"), eq(appUser.active, true), sql`not ${byEmail(email)}`));
    if (others?.n === 0) throw new AppError("LAST_ADMIN", "Debe quedar al menos un Administrador activo");
  }
  await db.update(appUser).set({ active }).where(byEmail(email));
}

/**
 * BOOTSTRAP_ADMIN_EMAILS acts only when the table has no ADMIN at all, active or not (DEC-11).
 * Returns how many users became ADMIN. Call inside a transaction.
 */
export async function bootstrapAdmins(db: Db, emails: readonly string[]): Promise<number> {
  if (emails.length === 0) return 0;
  await lockAdmins(db);
  const [admin] = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.role, "ADMIN")).limit(1);
  if (admin) return 0;
  for (const email of emails) {
    const updated = await db.update(appUser).set({ role: "ADMIN", active: true }).where(byEmail(email)).returning({ id: appUser.id });
    if (updated.length === 0) await db.insert(appUser).values({ email, role: "ADMIN" });
  }
  return emails.length;
}
