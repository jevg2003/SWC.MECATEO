import type { z } from "zod";
import { operationSchema, type Operation, type OperationInput, type RowNote, type updateOperationInput } from "@/contracts/operations";
import { AppError } from "@/contracts/shared/errors";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import * as repo from "../db/operations-repository";
import { createResolver, type Resolution } from "./resolve";

const PAGE_SIZE = 50;

/** DEC-17: the User sees all and changes only their own; the Administrator changes any. */
const canEdit = (row: repo.OperationRow, actor: Actor) => actor.role === "ADMIN" || row.createdBy === actor.email;

const duplicate = (id: number | undefined) => new AppError("CONFLICT", id ? `operación existente #${id}` : "Operación duplicada");

function accepted(resolution: Resolution): Extract<Resolution, { ok: true }> {
  if (resolution.ok) return resolution;
  throw new AppError("CONFLICT", resolution.issues.map((i: RowNote) => `${i.column}: ${i.reason}`).join(". "));
}

/** The row as the client gets it: only the fields of the output schema, field by field. */
function toOperation(row: repo.OperationRow, actor: Actor): Operation {
  const fields = Object.fromEntries(Object.keys(operationSchema.shape).map((key) => [key, row[key as keyof repo.OperationRow]]));
  return operationSchema.parse({
    ...fields,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    canEdit: !row.voidedAt && canEdit(row, actor),
  });
}

export async function listOperations(db: Db, page: number, actor: Actor) {
  const { rows, total } = await repo.listOperations(db, actor.companyId, page, PAGE_SIZE);
  return { items: rows.map((row) => toOperation(row, actor)), total, page, pageSize: PAGE_SIZE };
}

/** Writes must run inside a transaction: the change and its audit row go together. */
export async function createOperation(db: Db, input: OperationInput, actor: Actor) {
  const resolve = await createResolver(db, actor.companyId);
  const { row, warnings } = accepted(await resolve(input));
  const existing = (await repo.activeIdsByKey(db, actor.companyId, [row.dedupeKey])).get(row.dedupeKey);
  if (existing) throw duplicate(existing);
  const [saved] = await repo.insertOperations(db, actor.companyId, [{ ...row, createdBy: actor.email }]);
  if (!saved) throw duplicate(undefined);
  await repo.insertOperationAudit(db, actor.companyId, actor.email, "operation.create", [{ id: saved.id, after: saved }]);
  return { id: saved.id, warnings };
}

async function lockEditable(db: Db, id: number, actor: Actor) {
  const current = await repo.lockOperation(db, actor.companyId, id);
  if (!current) throw new AppError("NOT_FOUND", "La operación no existe");
  if (!canEdit(current, actor)) throw new AppError("FORBIDDEN", "Solo puede modificar sus propias operaciones");
  if (current.voidedAt) throw new AppError("CONFLICT", "La operación está anulada");
  return current;
}

export async function updateOperation(db: Db, { id, ...input }: z.infer<typeof updateOperationInput>, actor: Actor) {
  const current = await lockEditable(db, id, actor);
  const resolve = await createResolver(db, actor.companyId);
  const { row, warnings } = accepted(await resolve(input, current.coffeeType));
  const existing = (await repo.activeIdsByKey(db, actor.companyId, [row.dedupeKey])).get(row.dedupeKey);
  if (existing && existing !== id) throw duplicate(existing);
  // The yield table version of the registration stays: a table change never alters earlier operations.
  const saved = await repo.updateOperation(db, actor.companyId, id, { ...row, yieldVersion: current.yieldVersion });
  await repo.insertOperationAudit(db, actor.companyId, actor.email, "operation.update", [{ id, before: current, after: saved }]);
  return { id, warnings };
}

export async function voidOperation(db: Db, { id, reason }: { id: number; reason: string }, actor: Actor) {
  const current = await lockEditable(db, id, actor);
  const saved = await repo.updateOperation(db, actor.companyId, id, { voidedAt: new Date(), voidedBy: actor.email, voidReason: reason });
  await repo.insertOperationAudit(db, actor.companyId, actor.email, "operation.void", [{ id, before: current, after: saved }]);
  return { id };
}
