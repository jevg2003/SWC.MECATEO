import { asc, eq, sql } from "drizzle-orm";
import type { InviteMemberInput, Member, SetMemberActiveInput } from "@/contracts/members";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import type { Actor } from "../context";
import { setMemberActive } from "../db/app-user-repository";
import type { Db } from "../db/client";
import { appUser, auditLog, companyMember } from "../db/schema";

export async function listMembers(db: Db, companyId: CompanyId): Promise<Member[]> {
  return db
    .select({ email: companyMember.email, role: companyMember.role, active: companyMember.active })
    .from(companyMember)
    .where(eq(companyMember.companyId, companyId))
    .orderBy(asc(companyMember.email));
}

const audit = (db: Db, actor: Actor, action: string, email: string, after: object) =>
  db.insert(auditLog).values({ companyId: actor.companyId, actor: actor.email, action, entity: `member:${email}`, after });

/** Adds a person to the actor's company, or brings back a deactivated one. Call inside a transaction. */
export async function inviteMember(db: Db, { email, role }: InviteMemberInput, actor: Actor): Promise<{ email: string }> {
  await db.insert(appUser).values({ email }).onConflictDoNothing();
  // The membership keeps the stored spelling of the email.
  const [user] = await db.select({ email: appUser.email }).from(appUser).where(sql`lower(${appUser.email}) = ${email}`);
  const values = { companyId: actor.companyId, email: user!.email, role, invitedBy: actor.email };
  // Only an inactive row is overwritten, so an invitation can never demote an active ADMIN.
  const saved = await db
    .insert(companyMember)
    .values(values)
    .onConflictDoUpdate({
      target: [companyMember.companyId, companyMember.email],
      set: { role, active: true, invitedBy: actor.email },
      setWhere: eq(companyMember.active, false),
    })
    .returning({ email: companyMember.email });
  if (saved.length === 0) throw new AppError("CONFLICT", "Esa persona ya es usuario activo de la empresa");
  await audit(db, actor, "member.invite", user!.email, { role });
  return { email: user!.email };
}

/** Call inside a transaction: setMemberActive locks while it checks the last ADMIN. */
export async function changeMemberActive(db: Db, { email, active }: SetMemberActiveInput, actor: Actor): Promise<{ email: string }> {
  await setMemberActive(db, actor.companyId, email, active);
  await audit(db, actor, active ? "member.activate" : "member.deactivate", email, { active });
  return { email };
}
