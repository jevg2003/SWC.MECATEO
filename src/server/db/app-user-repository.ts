import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import type { AppUser } from "../context";
import type { Db } from "./client";
import { INITIAL_COMPANY_SLUG } from "./company-repository";
import { appUser, company, companyMember } from "./schema";

const byEmail = (email: string) => sql`lower(${appUser.email}) = lower(${email})`;
const memberByEmail = (companyId: CompanyId, email: string) =>
  and(eq(companyMember.companyId, companyId), sql`lower(${companyMember.email}) = lower(${email})`);

export async function findAppUserByEmail(db: Db, email: string): Promise<AppUser | null> {
  const [user] = await db.select({ email: appUser.email, active: appUser.active }).from(appUser).where(byEmail(email)).limit(1);
  if (!user) return null;
  const memberships = await db
    .select({ companyId: companyMember.companyId, role: companyMember.role, loadsDailyPrice: companyMember.loadsDailyPrice })
    .from(companyMember)
    .innerJoin(company, eq(company.id, companyMember.companyId))
    .where(and(eq(companyMember.email, user.email), eq(companyMember.active, true), isNull(company.archivedAt)))
    .orderBy(asc(companyMember.createdAt), asc(companyMember.companyId));
  return { ...user, memberships };
}

const lockAdmins = (db: Db) => db.execute(sql`select pg_advisory_xact_lock(hashtext('app_user:admins'))`);

/**
 * Activates or deactivates a membership. Invariant: at least one active ADMIN per company (DEC-11).
 * Call inside a transaction so the lock covers the check and the update.
 */
export async function setMemberActive(db: Db, companyId: CompanyId, email: string, active: boolean): Promise<void> {
  await lockAdmins(db);
  const [target] = await db
    .select({ role: companyMember.role, active: companyMember.active })
    .from(companyMember)
    .where(memberByEmail(companyId, email));
  if (!target) throw new AppError("NOT_FOUND", "Usuario no registrado");
  if (!active && target.role === "ADMIN" && target.active) {
    const [others] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(companyMember)
      .innerJoin(appUser, eq(appUser.email, companyMember.email))
      .where(
        and(
          eq(companyMember.companyId, companyId),
          eq(companyMember.role, "ADMIN"),
          eq(companyMember.active, true),
          eq(appUser.active, true),
          sql`not ${byEmail(email)}`,
        ),
      );
    if (others?.n === 0) throw new AppError("LAST_ADMIN", "Debe quedar al menos un Administrador activo");
  }
  await db.update(companyMember).set({ active }).where(memberByEmail(companyId, email));
}

/**
 * BOOTSTRAP_ADMIN_EMAILS acts only while the initial company has no ADMIN at all, active or not
 * (DEC-11). Returns how many people became ADMIN. Call inside a transaction.
 */
export async function bootstrapAdmins(db: Db, emails: readonly string[]): Promise<number> {
  if (emails.length === 0) return 0;
  await lockAdmins(db);
  const [initial] = await db.select({ id: company.id }).from(company).where(eq(company.slug, INITIAL_COMPANY_SLUG));
  if (!initial) throw new Error(`The initial company "${INITIAL_COMPANY_SLUG}" does not exist: run the migrations`);
  const companyId = initial.id;
  const [admin] = await db
    .select({ email: companyMember.email })
    .from(companyMember)
    .where(and(eq(companyMember.companyId, companyId), eq(companyMember.role, "ADMIN")))
    .limit(1);
  if (admin) return 0;
  for (const email of emails) {
    const [existing] = await db.update(appUser).set({ active: true }).where(byEmail(email)).returning({ email: appUser.email });
    // The membership keeps the stored spelling of the email.
    const [user] = existing ? [existing] : await db.insert(appUser).values({ email }).returning({ email: appUser.email });
    await db
      .insert(companyMember)
      .values({ companyId, email: user!.email, role: "ADMIN" })
      .onConflictDoUpdate({ target: [companyMember.companyId, companyMember.email], set: { role: "ADMIN", active: true } });
  }
  return emails.length;
}
