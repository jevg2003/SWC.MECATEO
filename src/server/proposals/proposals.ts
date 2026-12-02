import { z } from "zod";
import { ADMIN_KINDS, evidenceSchema, MAX_PENDING_PER_HOUR, PAYLOAD_SCHEMAS, type ProposalKind, type ProposalView } from "@/contracts/proposals";
import { AppError } from "@/contracts/shared/errors";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import { createOperation } from "../operations/operations";
import { saveContract, saveCosts } from "../pricing/admin";
import { addPrice } from "../competition/competition";
import { describeProposal } from "./display";
import * as repo from "./repository";

const HOUR_MS = 3_600_000;

/** The same server functions the manual endpoints call: same permissions, same audit rows. */
export interface ApplyDeps {
  createOperation: typeof createOperation;
  addPrice: typeof addPrice;
  saveContract: typeof saveContract;
  saveCosts: typeof saveCosts;
}
const REAL: ApplyDeps = { createOperation, addPrice, saveContract, saveCosts };

/** Contract and costs are for the Administrator, like their forms. */
export function assertKindAllowed(role: Actor["role"], kind: ProposalKind): void {
  if (ADMIN_KINDS.includes(kind) && role !== "ADMIN") throw new AppError("FORBIDDEN", "Solo el Administrador puede proponer o aplicar esto");
}

/** The fields that failed, never their values: the message may reach the model. */
export const invalidFields = (error: z.ZodError): string => [...new Set(error.issues.map((issue) => issue.path.join(".") || "datos"))].join(", ");

export interface NewProposal {
  kind: ProposalKind;
  payload: unknown;
  evidence: unknown;
}

/**
 * Stores a pending proposal. It validates with the schema of the manual form and writes nothing else:
 * no operation, price, contract or cost exists until a person applies it.
 */
export async function createProposal(db: Db, actor: Actor, { kind, payload, evidence }: NewProposal, now: Date): Promise<{ id: string; rows: ReturnType<typeof describeProposal> }> {
  assertKindAllowed(actor.role, kind);
  const proof = evidenceSchema.safeParse(evidence);
  if (!proof.success) throw new AppError("CONFLICT", `No se crea la propuesta sin respaldo: cite lo que dijo la persona o el archivo (${invalidFields(proof.error)}).`);
  const parsed = PAYLOAD_SCHEMAS[kind].safeParse(payload);
  if (!parsed.success) throw new AppError("CONFLICT", `Faltan o no son válidos estos datos: ${invalidFields(parsed.error)}.`);
  const names = kind === "competitor_price" ? await repo.competitorNames(db, actor.companyId, [(parsed.data as { competitorId: string }).competitorId]) : new Map<string, string>();
  const competitorName = kind === "competitor_price" ? names.get((parsed.data as { competitorId: string }).competitorId) : undefined;
  if (kind === "competitor_price" && !competitorName) throw new AppError("NOT_FOUND", "Ese competidor no existe en la empresa");
  // shortcut: count-then-insert can let two simultaneous requests pass the limit by one; use an advisory lock if it matters.
  if ((await repo.countSince(db, actor.companyId, actor.email, new Date(now.getTime() - HOUR_MS))) >= MAX_PENDING_PER_HOUR) {
    throw new AppError("CONFLICT", `Ya hay ${MAX_PENDING_PER_HOUR} propuestas en la última hora. Espere un momento antes de pedir otra.`);
  }
  const id = await repo.insertProposal(db, { companyId: actor.companyId, kind, payload: parsed.data, evidence: proof.data, proposedBy: actor.email, createdAt: now });
  return { id, rows: describeProposal(kind, parsed.data, competitorName) };
}

/** Pending proposals of the person, worded for the screen. */
export async function listPending(db: Db, actor: Actor): Promise<ProposalView[]> {
  const rows = await repo.pendingOf(db, actor.companyId, actor.email);
  const names = await repo.competitorNames(
    db,
    actor.companyId,
    rows.flatMap((row) => (row.kind === "competitor_price" ? [(row.payload as { competitorId: string }).competitorId] : [])),
  );
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    rows: describeProposal(row.kind, row.payload, names.get((row.payload as { competitorId?: string }).competitorId ?? "")),
    evidence: evidenceSchema.parse(row.evidence),
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Must run inside a transaction: the change, its audit row and the decision go together. */
async function decidable(db: Db, actor: Actor, id: string) {
  const row = await repo.lockProposal(db, actor.companyId, id);
  if (!row) throw new AppError("NOT_FOUND", "La propuesta no existe");
  assertKindAllowed(actor.role, row.kind);
  if (row.status !== "pending") throw new AppError("CONFLICT", "Esta propuesta ya fue aplicada o descartada");
  return row;
}

/**
 * Re-validates the stored payload and calls the manual flow's function with the CURRENT actor. The lock and the
 * status check make it idempotent: an applied proposal cannot be applied twice. A failure leaves it pending.
 */
export async function applyProposal(db: Db, actor: Actor, id: string, now: Date, deps: ApplyDeps = REAL): Promise<{ id: string; status: "applied" }> {
  const row = await decidable(db, actor, id);
  const parsed = PAYLOAD_SCHEMAS[row.kind].safeParse(row.payload);
  if (!parsed.success) throw new AppError("CONFLICT", `La propuesta ya no es válida: ${invalidFields(parsed.error)}.`);
  switch (row.kind) {
    case "operation":
      await deps.createOperation(db, parsed.data as Parameters<typeof createOperation>[1], actor);
      break;
    case "competitor_price":
      await deps.addPrice(db, parsed.data as Parameters<typeof addPrice>[1], actor, now);
      break;
    case "contract":
      await deps.saveContract(db, actor.companyId, parsed.data as Parameters<typeof saveContract>[2], actor.email, now);
      break;
    case "costs":
      await deps.saveCosts(db, actor.companyId, (parsed.data as { costs: Parameters<typeof saveCosts>[2] }).costs, actor.email, now);
      break;
  }
  await repo.markDecided(db, id, "applied", actor.email, now);
  return { id, status: "applied" };
}

export async function rejectProposal(db: Db, actor: Actor, id: string, now: Date): Promise<{ id: string; status: "rejected" }> {
  await decidable(db, actor, id);
  await repo.markDecided(db, id, "rejected", actor.email, now);
  return { id, status: "rejected" };
}
