import { describe, expect, it } from "vitest";
import { AppError } from "@/contracts/shared/errors";
import { appUser } from "./schema";
import { bootstrapAdmins, findAppUserByEmail, setAppUserActive } from "./app-user-repository";
import { hasTestDb, useTestDb } from "./test-db";

describe.skipIf(!hasTestDb)("app_user repository (Postgres)", () => {
  const { rollback } = useTestDb();

  it("refuses to deactivate the last active ADMIN with LAST_ADMIN", () =>
    rollback(async ({ db }) => {
      await db.delete(appUser);
      await db.insert(appUser).values([{ email: "a1@x.co", role: "ADMIN" }, { email: "a2@x.co", role: "ADMIN" }]);
      await setAppUserActive(db, "a1@x.co", false);
      const error = await setAppUserActive(db, "A2@x.co", false).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: "LAST_ADMIN" });
      expect(await findAppUserByEmail(db, "a2@x.co")).toMatchObject({ active: true });
    }));

  it("bootstraps admins only when there is no ADMIN", () =>
    rollback(async ({ db }) => {
      await db.delete(appUser);
      await db.insert(appUser).values({ email: "user@x.co", role: "USER" });
      expect(await bootstrapAdmins(db, ["boot@x.co", "user@x.co"])).toBe(2);
      expect(await findAppUserByEmail(db, "user@x.co")).toMatchObject({ role: "ADMIN", active: true });
      expect(await bootstrapAdmins(db, ["other@x.co"])).toBe(0);
      expect(await findAppUserByEmail(db, "other@x.co")).toBeNull();
    }));

  it("does nothing when an ADMIN already exists, even inactive", () =>
    rollback(async ({ db }) => {
      await db.delete(appUser);
      await db.insert(appUser).values({ email: "old@x.co", role: "ADMIN", active: false });
      expect(await bootstrapAdmins(db, ["boot@x.co"])).toBe(0);
    }));
});
