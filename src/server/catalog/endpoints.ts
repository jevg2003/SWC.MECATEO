import type { z } from "zod";
import {
  catalogInput,
  catalogOutput,
  codeOutput,
  companyTypesOutput,
  createCoffeeTypeInput,
  createUnitInput,
  deleteCoffeeTypeInput,
  deleteUnitInput,
  saveYieldTableInput,
  setCompanyTypesInput,
  updateCoffeeTypeInput,
  updateUnitInput,
  yieldVersionOutput,
} from "@/contracts/catalog";
import { assertOperator } from "../context";
import type { Db } from "../db/client";
import * as repo from "../db/catalog-repository";
import { auditLog } from "../db/schema";
import type { EndpointSpec } from "../http/define-endpoint";

export const catalogEndpoint = {
  name: "catalog.list",
  roles: ["ADMIN", "USER"],
  input: catalogInput,
  output: { ADMIN: catalogOutput, USER: catalogOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return repo.getCompanyCatalog(getDb(), actor.companyId, actor.role);
  },
} satisfies EndpointSpec<typeof catalogInput, { ADMIN: typeof catalogOutput; USER: typeof catalogOutput }>;

/** The catalog is shared by every company: operator-only. The change and its audit row share one transaction. */
function adminWrite<I extends z.ZodType, O extends z.ZodType>(
  name: string,
  input: I,
  output: O,
  write: (db: Db, input: z.infer<I>, actor: string) => Promise<z.input<O>>,
) {
  return {
    name,
    roles: ["ADMIN"],
    input,
    output: { ADMIN: output },
    async handler({ input: data, actor }) {
      assertOperator(actor);
      const { getPool, inTransaction } = await import("../db/client");
      return inTransaction(getPool(), async (tx) => {
        const result = await write(tx.db, data, actor.email);
        await tx.db.insert(auditLog).values({ actor: actor.email, action: name, entity: "catalog", after: data });
        return result;
      });
    },
  } satisfies EndpointSpec<I, { ADMIN: O }>;
}

/** The same shape for the six writes that answer with the affected code. */
function codeWrite<I extends z.ZodType<{ code: string }>>(name: string, input: I, write: (db: Db, input: z.infer<I>) => Promise<void>) {
  return adminWrite(name, input, codeOutput, async (db, data) => {
    await write(db, data);
    return { code: data.code };
  });
}

export const createCoffeeTypeEndpoint = codeWrite("catalog.createCoffeeType", createCoffeeTypeInput, repo.createCoffeeType);
export const updateCoffeeTypeEndpoint = codeWrite("catalog.updateCoffeeType", updateCoffeeTypeInput, repo.updateCoffeeType);
export const deleteCoffeeTypeEndpoint = codeWrite("catalog.deleteCoffeeType", deleteCoffeeTypeInput, (db, i) => repo.deleteCoffeeType(db, i.code));
export const createUnitEndpoint = codeWrite("catalog.createUnit", createUnitInput, repo.createUnit);
export const updateUnitEndpoint = codeWrite("catalog.updateUnit", updateUnitInput, repo.updateUnit);
export const deleteUnitEndpoint = codeWrite("catalog.deleteUnit", deleteUnitInput, (db, i) => repo.deleteUnit(db, i.code));

export const saveYieldTableEndpoint = adminWrite("catalog.saveYieldTable", saveYieldTableInput, yieldVersionOutput, async (db, input, actor) => ({
  version: await repo.saveYieldTable(db, input.rows, actor),
}));

/** Per company, so its ADMIN decides: no platform operator needed. */
export const setCompanyTypesEndpoint = {
  name: "catalog.setCompanyTypes",
  roles: ["ADMIN"],
  input: setCompanyTypesInput,
  output: { ADMIN: companyTypesOutput },
  async handler({ input, actor }) {
    const { getPool, inTransaction } = await import("../db/client");
    return inTransaction(getPool(), async (tx) => {
      await repo.setCompanyTypes(tx.db, actor.companyId, input.codes);
      await tx.db.insert(auditLog).values({ companyId: actor.companyId, actor: actor.email, action: "catalog.setCompanyTypes", entity: "catalog", after: input });
      return input;
    });
  },
} satisfies EndpointSpec<typeof setCompanyTypesInput, { ADMIN: typeof companyTypesOutput }>;
