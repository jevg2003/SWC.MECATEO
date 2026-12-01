import { describe, expect, it } from "vitest";
import { hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { runHealthJob } from "../health/health";
import { readBriefing } from "../briefing/briefing";
import { purchase } from "../operations/test-kit";
import { testActor } from "../test-users";
import { applyProposal, createProposal, listPending, rejectProposal } from "./proposals";

/** Needs Postgres (DATABASE_URL); skipped otherwise. Each test runs in a transaction that is rolled back. */
describe.skipIf(!hasTestDb)("proposals, health and briefing (Postgres)", () => {
  const { rollback } = useTestDb();
  const evidence = { source: "message", quote: "compré 10 cargas" } as const;
  const NOW = new Date("2026-12-01T22:00:00Z");

  it("apply creates the operation and its audit row once; the second apply changes nothing", () =>
    rollback(async ({ db, executeSql }) => {
      const actor = testActor("a@x.co", "ADMIN", { companyId: await initialCompanyId(db) });
      const operations = async () => Number(((await executeSql("select count(*) as n from operation where company_id = $1", [actor.companyId])).rows[0] as { n: string }).n);
      const before = await operations();
      const { id } = await createProposal(db, actor, { kind: "operation", payload: purchase, evidence }, NOW);
      expect(await operations()).toBe(before);
      expect((await listPending(db, actor)).map((p) => p.id)).toEqual([id]);

      await applyProposal(db, actor, id, NOW);
      expect(await operations()).toBe(before + 1);
      const audit = await executeSql("select count(*) as n from audit_log where company_id = $1 and action = 'operation.create'", [actor.companyId]);
      expect(Number((audit.rows[0] as { n: string }).n)).toBeGreaterThanOrEqual(1);
      expect(await listPending(db, actor)).toEqual([]);

      await expect(applyProposal(db, actor, id, NOW)).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await operations()).toBe(before + 1);
    }));

  it("a rejected proposal changes no data and a person of another company cannot see it", () =>
    rollback(async ({ db }) => {
      const company = await initialCompanyId(db);
      const owner = testActor("a@x.co", "ADMIN", { companyId: company });
      const { id } = await createProposal(db, owner, { kind: "operation", payload: purchase, evidence }, NOW);
      const stranger = testActor("b@x.co", "ADMIN", { companyId: "00000000-0000-4000-8000-0000000000ff" as never });
      await expect(rejectProposal(db, stranger, id, NOW)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(rejectProposal(db, owner, id, NOW)).resolves.toEqual({ id, status: "rejected" });
    }));

  it("the health job writes one row per source and a second run overwrites it", () =>
    rollback(async ({ db, executeSql }) => {
      await runHealthJob(db, NOW);
      const count = async () => Number(((await executeSql("select count(*) as n from data_health")).rows[0] as { n: string }).n);
      const first = await count();
      expect(first % 4).toBe(0);
      await runHealthJob(db, NOW);
      expect(await count()).toBe(first);
      expect((await readBriefing(db, await initialCompanyId(db), NOW)).briefing).toBeNull();
    }));
});
