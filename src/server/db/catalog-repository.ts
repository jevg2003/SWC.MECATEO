import { asc, desc, eq, sql } from "drizzle-orm";
import type { Catalog } from "@/contracts/catalog";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import type { YieldRow } from "@/core/catalog/yield-table";
import { UNIT_CATALOG_CODE, UNITS } from "@/core/operations/import-row";
import type { Db } from "./client";
import { coffeeType, operation, unit, yieldTableRow } from "./schema";
import { authorFor } from "./settings-repository";

/** Turns the expected Postgres constraint errors into a business error; anything else is rethrown. */
async function translate<T>(work: Promise<T>, messages: Partial<Record<"23505" | "23503", string>>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code;
    const message = code === "23505" || code === "23503" ? messages[code] : undefined;
    if (message) throw new AppError("CONFLICT", message);
    throw error;
  }
}

const found = (rows: unknown[]) => {
  if (rows.length === 0) throw new AppError("NOT_FOUND", "No existe en el catálogo");
};

export async function listCatalog(db: Db) {
  const coffeeTypes = await db.select().from(coffeeType).orderBy(asc(coffeeType.name));
  const units = await db.select().from(unit).orderBy(asc(unit.name));
  const [last] = await db.select().from(yieldTableRow).orderBy(desc(yieldTableRow.version)).limit(1);
  const rows = last ? await db.select().from(yieldTableRow).where(eq(yieldTableRow.version, last.version)).orderBy(asc(yieldTableRow.fr)) : [];
  const yieldTable = last
    ? {
        version: last.version,
        validFrom: last.validFrom.toISOString(),
        editedBy: last.editedBy,
        rows: rows.map(({ fr, kgExcelso, kgPasilla }) => ({ fr, kgExcelso, kgPasilla })),
      }
    : null;
  return { coffeeTypes, units, yieldTable };
}

/** The catalog as one company sees it. */
export async function getCompanyCatalog(db: Db, companyId: CompanyId) {
  const catalog = await listCatalog(db);
  const author = await authorFor(db, companyId);
  return { ...catalog, yieldTable: catalog.yieldTable && { ...catalog.yieldTable, editedBy: author(catalog.yieldTable.editedBy) } };
}

const UNIT_IN_USE = "La unidad está en uso: desactívela en lugar de eliminarla";

export async function createCoffeeType(db: Db, input: { code: string; name: string; cupScore?: string | null }): Promise<void> {
  await translate(db.insert(coffeeType).values(input), { "23505": "Ya existe un tipo de café con ese código" });
}

export async function updateCoffeeType(db: Db, input: { code: string; name: string; active: boolean; cupScore?: string | null }): Promise<void> {
  const { code, ...changes } = input;
  found(await db.update(coffeeType).set(changes).where(eq(coffeeType.code, code)).returning());
}

export async function deleteCoffeeType(db: Db, code: string): Promise<void> {
  found(
    await translate(db.delete(coffeeType).where(eq(coffeeType.code, code)).returning(), {
      "23503": "El tipo de café está en uso: desactívelo en lugar de eliminarlo",
    }),
  );
}

export async function createUnit(db: Db, input: Omit<Catalog["units"][number], "active">): Promise<void> {
  await translate(db.insert(unit).values(input), { "23505": "Ya existe una unidad con ese código", "23503": "El tipo de café no existe" });
}

export async function updateUnit(db: Db, input: { code: string; name: string; active: boolean }): Promise<void> {
  const { code, ...changes } = input;
  found(await db.update(unit).set(changes).where(eq(unit.code, code)).returning());
}

export async function deleteUnit(db: Db, code: string): Promise<void> {
  // Operations store the unit as KG, CARGA..., not the catalog code, so no foreign key protects it.
  const used = UNITS.find((name) => UNIT_CATALOG_CODE[name] === code);
  if (used && (await db.select({ id: operation.id }).from(operation).where(eq(operation.unit, used)).limit(1)).length > 0) {
    throw new AppError("CONFLICT", UNIT_IN_USE);
  }
  found(await translate(db.delete(unit).where(eq(unit.code, code)).returning(), { "23503": UNIT_IN_USE }));
}

/** Inserts a whole new version. Must run inside a transaction: the lock serialises concurrent saves. */
export async function saveYieldTable(db: Db, rows: readonly YieldRow[], editedBy: string): Promise<number> {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('yield_table'))`);
  const [last] = await db.select({ version: yieldTableRow.version }).from(yieldTableRow).orderBy(desc(yieldTableRow.version)).limit(1);
  const version = (last?.version ?? 0) + 1;
  await db.insert(yieldTableRow).values(rows.map((row) => ({ ...row, version, editedBy })));
  return version;
}
