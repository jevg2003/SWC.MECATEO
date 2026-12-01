import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { AppError } from "@/contracts/shared/errors";
import { appUser, company, companyMember } from "./schema";
import { bootstrapAdmins, findAppUserByEmail, setMemberActive } from "./app-user-repository";
import { addMember, createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "./test-db";

describe.skipIf(!hasTestDb)("app_user repository (Postgres)", () => {
  const { rollback } = useTestDb();

  it("answers only the active memberships of companies that are not archived", () =>
    rollback(async ({ db }) => {
      const [a, b, c] = [await createTestCompany(db), await createTestCompany(db), await createTestCompany(db)];
      await addMember(db, a, "p@x.co", "ADMIN");
      await addMember(db, b, "p@x.co", "USER", true);
      await addMember(db, c, "p@x.co", "ADMIN");
      await db.update(company).set({ archivedAt: new Date() }).where(eq(company.id, c));
      const found = await findAppUserByEmail(db, "P@x.co");
      expect(found?.memberships).toHaveLength(2);
      expect(found?.memberships).toEqual(
        expect.arrayContaining([
          { companyId: a, role: "ADMIN", loadsDailyPrice: false },
          { companyId: b, role: "USER", loadsDailyPrice: true },
        ]),
      );
      await setMemberActive(db, b, "p@x.co", false);
      expect((await findAppUserByEmail(db, "p@x.co"))?.memberships.map((m) => m.companyId)).toEqual([a]);
    }));

  it("refuses to deactivate the last active ADMIN of that company, whatever other companies have", () =>
    rollback(async ({ db }) => {
      const [a, b] = [await createTestCompany(db), await createTestCompany(db)];
      await addMember(db, a, "a1@x.co", "ADMIN");
      await addMember(db, a, "a2@x.co", "ADMIN");
      await addMember(db, b, "b1@x.co", "ADMIN");
      await setMemberActive(db, a, "a1@x.co", false);
      const error = await setMemberActive(db, a, "A2@x.co", false).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: "LAST_ADMIN" });
      expect((await findAppUserByEmail(db, "a2@x.co"))?.memberships).toHaveLength(1);
      await expect(setMemberActive(db, a, "b1@x.co", false)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }));

  it("bootstraps ADMIN members of the initial company only while it has none", () =>
    rollback(async ({ db }) => {
      await db.delete(appUser);
      const initial = await initialCompanyId(db);
      // An ADMIN of another company does not count.
      await addMember(db, await createTestCompany(db), "other@x.co", "ADMIN");
      await addMember(db, initial, "User@x.co", "USER");
      expect(await bootstrapAdmins(db, ["boot@x.co", "user@x.co"])).toBe(2);
      for (const email of ["boot@x.co", "user@x.co"]) {
        expect((await findAppUserByEmail(db, email))?.memberships).toEqual([{ companyId: initial, role: "ADMIN", loadsDailyPrice: false }]);
      }
      expect(await bootstrapAdmins(db, ["late@x.co"])).toBe(0);
      expect(await findAppUserByEmail(db, "late@x.co")).toBeNull();
    }));

  it("does nothing when the initial company already has an ADMIN, even inactive", () =>
    rollback(async ({ db }) => {
      await db.delete(companyMember);
      const initial = await initialCompanyId(db);
      await addMember(db, initial, "old@x.co", "ADMIN");
      await db.update(companyMember).set({ active: false });
      expect(await bootstrapAdmins(db, ["boot@x.co"])).toBe(0);
    }));
});
