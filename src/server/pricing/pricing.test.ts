import { asc } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dailyQuotesInput } from "@/contracts/shared/market";
import { hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import type { CompanyId } from "@/contracts/shared/company";
import { testActor } from "../test-users";
import type { TxContext } from "../db/client";
import { createQueues, PRICING_SNAPSHOT_QUEUE } from "../jobs/queues";
import { saveDailyQuotes } from "../market/daily-quotes";
import { saveSetting } from "../settings/settings";
import { pricingDetail, saveContract, saveCosts } from "./admin";
import { runBandJob, runSnapshotJob } from "./jobs";
import { pmpResult, userBand } from "./schema";
import { at, DAY, emptyPricing, exampleCosts, intlContract, nationalContract, seedMarket } from "./test-fixtures";
import { readUserBand } from "./user-band";

const ACTOR = "admin@x.co";
// Set by every test before it writes: the initial company.
let company: CompanyId;
const query = { coffeeType: "pergamino_seco", fr: 94 };
const bands = (tx: TxContext) => tx.db.select().from(userBand).orderBy(asc(userBand.fr));
const results = (tx: TxContext) => tx.db.select().from(pmpResult);

async function setup(tx: TxContext, { marginPct = "5" as string | null, trm = "3497" as string | null, contracts = [intlContract] } = {}) {
  await emptyPricing(tx);
  await seedMarket(tx, { trm });
  company = await initialCompanyId(tx.db);
  await saveCosts(tx.db, company, exampleCosts(marginPct), ACTOR, at("08:00"));
  for (const contract of contracts) await saveContract(tx.db, company, { contract: { ...contract, active: trm !== null && contract.active } }, ACTOR, at("08:00"));
}

describe.skipIf(!hasTestDb)("pricing (Postgres, fixed clock)", () => {
  const { rollback } = useTestDb();
  let boss: PgBoss;
  beforeAll(async () => {
    boss = new PgBoss(process.env.DATABASE_URL ?? "");
    await boss.start();
    await createQueues(boss);
  });
  afterAll(() => boss.stop({ graceful: false }));

  it("inserting the day's FNC enqueues the job that creates one pmp_result per active contract", () =>
    rollback(async (tx) => {
      await emptyPricing(tx);
      company = await initialCompanyId(tx.db);
      await saveCosts(tx.db, company, exampleCosts(), ACTOR, at("08:00"));
      await tx.executeSql("insert into trm_rate (valid_from, valid_to, value) values ($1, $1, 3497)", [DAY]);
      await saveContract(tx.db, company, { contract: { ...intlContract, active: false } }, ACTOR, at("08:00"));
      await saveDailyQuotes(tx, boss, dailyQuotesInput.parse({ valueDate: DAY, fncFr94: "2130000", kcClose: "268.20", pasilla: "12000", confirm: true }), testActor(ACTOR, "ADMIN", { companyId: company, isOperator: true }));
      await saveContract(tx.db, company, { contract: intlContract }, ACTOR, at("09:00"));
      await saveContract(tx.db, company, { contract: nationalContract }, ACTOR, at("09:00"));
      await tx.executeSql("delete from pmp_result");

      const { rows } = await tx.executeSql("select data from pgboss.job where name = $1 and data->>'valueDate' = $2 and state = 'created'", [PRICING_SNAPSHOT_QUEUE, DAY]);
      expect(rows).toHaveLength(1);
      expect(await runSnapshotJob(tx.db, (rows[0] as { data: unknown }).data, at("10:00"))).toEqual({ valueDate: DAY, publish: false });
      const stored = await results(tx);
      expect(stored.map((r) => (r.result as { pmp: string }).pmp).sort()).toEqual(["1920819", "1987847"]);
    }));

  it("publishes at 17:00, and a 17:30 correction changes pmp_result but not the day's band", () =>
    rollback(async (tx) => {
      await setup(tx);
      await saveSetting(tx.db, company, { key: "pricing.band", value: { stepCopCarga: 50_000, publishedFr: [94, 88], snapshotTime: "17:00" } }, ACTOR);
      expect(await runBandJob(tx.db, null, at("16:59"))).toEqual({ published: 0 });
      expect(await runBandJob(tx.db, null, at("17:00"))).toEqual({ published: 2 });
      const published = await bands(tx);
      expect(published.map((b) => [b.coffeeType, b.fr, b.status])).toEqual([["pergamino_seco", 88, "OK"], ["pergamino_seco", 94, "OK"]]);
      expect(published[1]?.lowCopCarga).toBe(1_900_000);

      const before = (await results(tx)).length;
      await seedMarket(tx, { kc: "300" });
      expect(await runSnapshotJob(tx.db, { valueDate: DAY }, at("17:30"))).toEqual({ valueDate: DAY, publish: true });
      expect((await results(tx)).length).toBe(before + 2);
      expect((await pricingDetail(tx.db, company)).rows.find((r) => r.fr === 94)?.result).not.toMatchObject({ pmp: "1920819" });
      expect(await runBandJob(tx.db, { valueDate: DAY }, at("17:30"))).toEqual({ published: 0 });
      expect(await bands(tx)).toEqual(published);
    }));

  it("keeps old results with their versions when the formula changes", () =>
    rollback(async (tx) => {
      await setup(tx);
      const [first] = (await pricingDetail(tx.db, company)).rows;
      const changed = { ...intlContract, formula: { ...intlContract.formula, differential: "30" } as typeof intlContract.formula };
      await saveContract(tx.db, company, { contractId: first!.contractId, contract: changed }, ACTOR, at("11:00"));
      const stored = await results(tx);
      expect(stored.map((r) => r.contractVersion).sort()).toEqual([1, 2]);
      expect((stored.find((r) => r.contractVersion === 1)!.result as { pmp: string }).pmp).toBe("1920819");
    }));

  it("publishes the day's band when a contract is activated after 17:00, and not before", () =>
    rollback(async (tx) => {
      await setup(tx, { contracts: [] });
      expect(await runBandJob(tx.db, null, at("17:00"))).toEqual({ published: 0 });
      await saveContract(tx.db, company, { contract: nationalContract }, ACTOR, at("16:00"));
      expect(await bands(tx)).toEqual([]);
      await saveContract(tx.db, company, { contract: intlContract }, ACTOR, at("17:30"));
      expect((await bands(tx)).map((b) => [b.fr, b.status])).toEqual([[94, "OK"]]);
    }));

  it("does not activate a contract with a missing input; the Administrator sees what is missing", () =>
    rollback(async (tx) => {
      await setup(tx, { trm: null });
      await expect(saveContract(tx.db, company, { contract: intlContract }, ACTOR, at("08:00"))).rejects.toMatchObject({ code: "CONFLICT", detail: { missing: ["trm"] } });
    }));

  it("publishes nothing without TRM: retries, and the USER only gets NO_PRICE_TODAY", () =>
    rollback(async (tx) => {
      await setup(tx);
      await tx.executeSql("delete from trm_rate");
      await expect(runBandJob(tx.db, null, at("17:00"))).rejects.toThrow("waiting for market data");
      expect(await bands(tx)).toEqual([]);
      expect(await readUserBand(tx.db, company, query, at("17:05"))).toEqual({ date: DAY, status: "NO_PRICE_TODAY", band: null, light: null });
      await runSnapshotJob(tx.db, { valueDate: DAY }, at("17:05"));
      expect((await pricingDetail(tx.db, company)).rows[0]?.result).toEqual({ status: "MISSING_INPUT", missing: ["trm"] });
    }));

  it("incomplete structure: no user_band and 'pending setup' for the USER", () =>
    rollback(async (tx) => {
      await setup(tx, { marginPct: null });
      expect(await runBandJob(tx.db, null, at("17:00"))).toEqual({ published: 0 });
      expect(await bands(tx)).toEqual([]);
      expect(await readUserBand(tx.db, company, query, at("17:05"))).toEqual({ date: DAY, status: "PENDING_SETUP", band: null, light: null });
      expect((await pricingDetail(tx.db, company)).rows[0]?.result).toMatchObject({ status: "INCOMPLETE_STRUCTURE" });
    }));

  it("publishes no band for an FR without a yield table row", () =>
    rollback(async (tx) => {
      await setup(tx);
      await saveSetting(tx.db, company, { key: "pricing.band", value: { stepCopCarga: 50_000, publishedFr: [92, 94, 104], snapshotTime: "17:00" } }, ACTOR);
      await tx.executeSql("delete from yield_table_row where fr in (92, 104)");
      expect(await runBandJob(tx.db, null, at("17:00"))).toEqual({ published: 1 });
      expect((await bands(tx)).map((b) => b.fr)).toEqual([94]);
    }));

  it("uses the lowest PMP, or the marked reference contract, and keeps the last business day's band", () =>
    rollback(async (tx) => {
      await setup(tx, { contracts: [intlContract, nationalContract] });
      await runBandJob(tx.db, null, at("17:00"));
      expect((await bands(tx))[0]?.lowCopCarga).toBe(1_900_000);
      expect((await pricingDetail(tx.db, company)).rows.filter((r) => r.isBandReference).map((r) => r.contractName)).toEqual(["CANARY-CONTRACT"]);

      await tx.executeSql("delete from user_band");
      const national = (await pricingDetail(tx.db, company)).rows.find((r) => r.contractName === "CANARY-NATIONAL")!;
      await saveContract(tx.db, company, { contractId: national.contractId, contract: { ...nationalContract, isReference: true } }, ACTOR, at("16:00"));
      await runBandJob(tx.db, null, at("17:00"));
      expect((await bands(tx))[0]?.lowCopCarga).toBe(1_950_000);

      // Next morning, before 17:00: still yesterday's. After 17:00 without data: no price today.
      const morning = await readUserBand(tx.db, company, { ...query, price: "1900000" }, new Date("2026-12-01T09:00:00-05:00"));
      expect(morning).toMatchObject({ date: DAY, status: "OK", light: "GREEN" });
      expect((await readUserBand(tx.db, company, query, new Date("2026-12-01T17:05:00-05:00"))).status).toBe("NO_PRICE_TODAY");
    }));

  it("NOT_VIABLE carries no figure, and an unpublished FR is refused", () =>
    rollback(async (tx) => {
      await setup(tx, { contracts: [{ ...intlContract, formula: { ...intlContract.formula, differential: "-260" } as typeof intlContract.formula }] });
      await runBandJob(tx.db, null, at("17:00"));
      expect(await readUserBand(tx.db, company, { ...query, price: "1" }, at("17:05"))).toEqual({ date: DAY, status: "NOT_VIABLE", band: null, light: null });
      await expect(readUserBand(tx.db, company, { ...query, fr: 95 }, at("17:05"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    }));
});
