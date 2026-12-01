import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { SEED_YIELD_ROWS } from "@/core/catalog/yield-table";
import { DEFAULT_UNITS } from "@/core/catalog/units";
import { createCoffeeType, deleteCoffeeType, listCatalog, saveYieldTable, updateCoffeeType } from "./catalog-repository";
import { yieldTableRow } from "./schema";
import { hasTestDb, useTestDb } from "./test-db";

describe.skipIf(!hasTestDb)("catalog repository (Postgres)", () => {
  const { rollback } = useTestDb();

  it("has the DEC-03 seed", () =>
    rollback(async (tx) => {
      const { coffeeTypes, units } = await listCatalog(tx.db);
      expect(coffeeTypes.map((t) => t.code)).toEqual(expect.arrayContaining(["pergamino_seco", "excelso", "pasilla", "especial"]));
      for (const unit of DEFAULT_UNITS) {
        const stored = units.find((u) => u.code === unit.code);
        expect(stored?.onlyCoffeeType).toBe(unit.onlyCoffeeType);
        expect(Number(stored?.kgPerUnit)).toBe(Number(unit.kgPerUnit));
      }
      const seeded = await tx.db.select().from(yieldTableRow).where(eq(yieldTableRow.version, 1)).orderBy(asc(yieldTableRow.fr));
      expect(seeded.map((r) => [r.fr, r.kgExcelso, r.kgPasilla])).toEqual(SEED_YIELD_ROWS.map((r) => [r.fr, r.kgExcelso, r.kgPasilla]));
    }));

  it("makes a new type available and rejects a repeated code", () =>
    rollback(async (tx) => {
      await createCoffeeType(tx.db, { code: "t_nuevo", name: "Nuevo" });
      expect((await listCatalog(tx.db)).coffeeTypes).toContainEqual({ code: "t_nuevo", name: "Nuevo", active: true, cupScore: null });
      await expect(createCoffeeType(tx.db, { code: "t_nuevo", name: "Otro" })).rejects.toMatchObject({ code: "CONFLICT" });
    }));

  it("only deactivates a type that has operations", () =>
    rollback(async (tx) => {
      await createCoffeeType(tx.db, { code: "t_usado", name: "Usado" });
      // Stands in for the F3 operation table: any plain foreign key to coffee_type.
      await tx.executeSql("create table t_operation (coffee_type text references coffee_type(code))");
      await tx.executeSql("insert into t_operation values ('t_usado')");
      await tx.executeSql("savepoint before_delete");
      await expect(deleteCoffeeType(tx.db, "t_usado")).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("desactívelo") });
      await tx.executeSql("rollback to savepoint before_delete");
      await updateCoffeeType(tx.db, { code: "t_usado", name: "Usado", active: false });
      expect((await listCatalog(tx.db)).coffeeTypes).toContainEqual({ code: "t_usado", name: "Usado", active: false, cupScore: null });
    }));

  it("creates a new yield table version and leaves previous rows intact", () =>
    rollback(async (tx) => {
      const before = await tx.db.select().from(yieldTableRow).orderBy(asc(yieldTableRow.version), asc(yieldTableRow.fr));
      const version = await saveYieldTable(tx.db, [{ fr: 94, kgExcelso: "93.09", kgPasilla: "7.00" }], "admin@x.co");
      expect(version).toBe(Math.max(...before.map((r) => r.version)) + 1);
      const after = await tx.db.select().from(yieldTableRow).orderBy(asc(yieldTableRow.version), asc(yieldTableRow.fr));
      expect(after.slice(0, before.length)).toEqual(before);
      expect((await listCatalog(tx.db)).yieldTable).toMatchObject({ version, editedBy: "admin@x.co", rows: [{ fr: 94, kgPasilla: "7.00" }] });
    }));
});
