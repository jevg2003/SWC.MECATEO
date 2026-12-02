import { describe, expect, it } from "vitest";
import { operationInputSchema } from "@/contracts/operations";
import { createCoffeeType, getCompanyCatalog, setCompanyTypes } from "../db/catalog-repository";
import { createTestCompany, hasTestDb, useTestDb } from "../db/test-db";
import { createOperation } from "../operations/operations";
import { purchase } from "../operations/test-kit";
import { bandOptions } from "../pricing/user-band";
import { testActor } from "../test-users";

/** R-24: a company sees and records only the coffee types it handles. */
describe.skipIf(!hasTestDb)("coffee types of a company (Postgres)", () => {
  const { rollback } = useTestDb();
  const codes = (types: { code: string }[]) => types.map((t) => t.code);

  it("shows a USER only the company's types and flags the rest for the ADMIN", () =>
    rollback(async ({ db }) => {
      const companyId = await createTestCompany(db);
      await setCompanyTypes(db, companyId, ["pergamino_seco"]);

      expect(codes((await getCompanyCatalog(db, companyId, "USER")).coffeeTypes)).toEqual(["pergamino_seco"]);
      expect(codes((await bandOptions(db, companyId)).coffeeTypes)).toEqual(["pergamino_seco"]);
      const admin = (await getCompanyCatalog(db, companyId, "ADMIN")).coffeeTypes;
      expect(admin.length).toBeGreaterThan(1);
      expect(codes(admin.filter((t) => t.enabled))).toEqual(["pergamino_seco"]);
    }));

  it("refuses an operation of another type until the ADMIN assigns it, new types included", () =>
    rollback(async ({ db }) => {
      const companyId = await createTestCompany(db);
      await setCompanyTypes(db, companyId, ["pergamino_seco"]);
      await createCoffeeType(db, { code: "geisha_r24", name: "Geisha" });
      const actor = testActor("a@x.co", "ADMIN", { companyId });
      const input = operationInputSchema.parse({ ...purchase, tipo_cafe: "geisha_r24" });

      await expect(createOperation(db, input, actor)).rejects.toThrow("La empresa no maneja este tipo de café");
      await setCompanyTypes(db, companyId, ["pergamino_seco", "geisha_r24"]);
      await expect(createOperation(db, input, actor)).resolves.toMatchObject({ id: expect.any(Number) });
    }));

  it("refuses a code that is not in the catalog", () =>
    rollback(async ({ db }) => {
      const companyId = await createTestCompany(db);
      await expect(setCompanyTypes(db, companyId, ["no_existe"])).rejects.toThrow("El tipo de café no existe");
    }));
});
