import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { CompanyId } from "@/contracts/shared/company";
import type { Db } from "../db/client";
import { aiProposal, competitor } from "../db/schema";

export type ProposalRow = typeof aiProposal.$inferSelect;

export async function insertProposal(db: Db, values: typeof aiProposal.$inferInsert): Promise<string> {
  const [row] = await db.insert(aiProposal).values(values).returning({ id: aiProposal.id });
  return row!.id;
}

/** Proposals the person made in the last hour, decided or not: the limit is on asking, not on pending ones. */
export async function countSince(db: Db, companyId: CompanyId, email: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(aiProposal)
    .where(and(eq(aiProposal.companyId, companyId), eq(aiProposal.proposedBy, email), gte(aiProposal.createdAt, since)));
  return row?.n ?? 0;
}

export const pendingOf = (db: Db, companyId: CompanyId, email: string) =>
  db
    .select()
    .from(aiProposal)
    .where(and(eq(aiProposal.companyId, companyId), eq(aiProposal.proposedBy, email), eq(aiProposal.status, "pending")))
    .orderBy(desc(aiProposal.createdAt));

/** Row lock: two people applying the same proposal run one after the other, and the second sees it decided. */
export async function lockProposal(db: Db, companyId: CompanyId, id: string): Promise<ProposalRow | undefined> {
  const [row] = await db
    .select()
    .from(aiProposal)
    .where(and(eq(aiProposal.id, id), eq(aiProposal.companyId, companyId)))
    .for("update");
  return row;
}

export async function markDecided(db: Db, id: string, status: "applied" | "rejected", email: string, now: Date): Promise<void> {
  await db.update(aiProposal).set({ status, decidedBy: email, decidedAt: now }).where(eq(aiProposal.id, id));
}

export async function competitorNames(db: Db, companyId: CompanyId, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db.select({ id: competitor.id, name: competitor.name }).from(competitor).where(and(eq(competitor.companyId, companyId), inArray(competitor.id, ids)));
  return new Map(rows.map((row) => [row.id, row.name]));
}
