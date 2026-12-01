import type { z } from "zod";
import {
  comparisonInput,
  comparisonOutput,
  importConfirmInput,
  importConfirmOutput,
  importPreviewInput,
  importPreviewOutput,
  listOperationsInput,
  listOperationsOutput,
  operationInputSchema,
  savedOperationOutput,
  updateOperationInput,
  voidOperationInput,
  voidedOperationOutput,
} from "@/contracts/operations";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import type { EndpointSpec } from "../http/define-endpoint";
import { compareWithMarket } from "./comparison";
import { importConfirm, importPreview } from "./imports";
import { createOperation, listOperations, updateOperation, voidOperation } from "./operations";

/** Runs a use case in one transaction. Tests pass the rolled-back transaction of the test. */
export type Run = <T>(work: (db: Db) => Promise<T>) => Promise<T>;

const transactional: Run = async (work) => {
  const { getPool, inTransaction } = await import("../db/client");
  return inTransaction(getPool(), (tx) => work(tx.db));
};

export function operationEndpoints(run: Run = transactional) {
  /** Both roles, same output: operations carry no costs, and ownership is checked by the use case. */
  function endpoint<I extends z.ZodType, O extends z.ZodType>(
    name: string,
    input: I,
    output: O,
    work: (db: Db, input: z.infer<I>, actor: Actor) => Promise<z.input<O>>,
  ) {
    return {
      name,
      roles: ["ADMIN", "USER"],
      input,
      output: { ADMIN: output, USER: output },
      handler: ({ input: data, actor }) => run((db) => work(db, data, actor)),
    } satisfies EndpointSpec<I, { ADMIN: O; USER: O }>;
  }

  return {
    comparison: endpoint("operations.comparison", comparisonInput, comparisonOutput, (db, input, actor) => compareWithMarket(db, actor.companyId, input)),
    list: endpoint("operations.list", listOperationsInput, listOperationsOutput, (db, input, actor) => listOperations(db, input.page, actor)),
    create: endpoint("operations.create", operationInputSchema, savedOperationOutput, createOperation),
    update: endpoint("operations.update", updateOperationInput, savedOperationOutput, updateOperation),
    void: endpoint("operations.void", voidOperationInput, voidedOperationOutput, voidOperation),
    preview: endpoint("operations.importPreview", importPreviewInput, importPreviewOutput, (db, input, actor) => importPreview(db, input.file, actor)),
    confirm: endpoint("operations.importConfirm", importConfirmInput, importConfirmOutput, (db, input, actor) => importConfirm(db, input.batchId, actor)),
  };
}
