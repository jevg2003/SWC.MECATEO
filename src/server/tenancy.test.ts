import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { operationInputSchema, updateOperationInput } from "@/contracts/operations";
import type { CompanyId } from "@/contracts/shared/company";
import { COMPANY_COOKIE, type Actor, type Role } from "./context";
import { findAppUserByEmail } from "./db/app-user-repository";
import { getCompanyCatalog, saveYieldTable } from "./db/catalog-repository";
import type { Db, TxContext } from "./db/client";
import * as operationsRepo from "./db/operations-repository";
import { alert, company, quote } from "./db/schema";
import { addMember, createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "./db/test-db";
import { parseEnv } from "./env";
import { defineEndpoint, type EndpointDeps } from "./http/define-endpoint";
import { getMarketSnapshot } from "./market/snapshot";
import { importConfirm, importPreview } from "./operations/imports";
import { createOperation, listOperations, updateOperation, voidOperation } from "./operations/operations";
import { csvFile, purchase } from "./operations/test-kit";
import { listContracts, pricingDetail, saveContract, saveCosts } from "./pricing/admin";
import { runBandJob, runSnapshotJob } from "./pricing/jobs";
import { userBand } from "./pricing/schema";
import { at, DAY, emptyPricing, exampleCosts, intlContract, seedMarket } from "./pricing/test-fixtures";
import { readUserBand } from "./pricing/user-band";
import { getSettingsSnapshot, readSetting, saveSetting } from "./settings/settings";
import { listAlerts, markSeen } from "./signals/alerts";
import { evaluateSignals } from "./signals/evaluate";
import { testActor } from "./test-users";

const ORIGIN = "https://swc.example.co";
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });
const who = z.strictObject({ companyId: z.string(), role: z.string() });

/** Who am I, and in which company, through the wrapper every route is built with. */
async function call(tx: TxContext, email: string, cookie?: string, roles: Role[] = ["ADMIN", "USER"]) {
  const deps: EndpointDeps = { env, findUserByEmail: (address) => findAppUserByEmail(tx.db, address) };
  const headers: Record<string, string> = { "x-access-email": email };
  if (cookie !== undefined) headers.cookie = `theme=dark; ${COMPANY_COOKIE}=${cookie}`;
  const handler = defineEndpoint(
    {
      name: "test.whoami",
      roles,
      input: z.strictObject({}),
      output: { ADMIN: who, USER: who },
      handler: ({ actor }: { actor: Actor }) => ({ companyId: actor.companyId, role: actor.role }),
    },
    deps,
  );
  const response = await handler(new Request(`${ORIGIN}/api/x`, { headers }));
  return { status: response.status, body: (await response.json()) as { code?: string; companyId?: string; role?: string } };
}

async function twoCompanies(db: Db): Promise<[CompanyId, CompanyId]> {
  return [await initialCompanyId(db), await createTestCompany(db)];
}

describe.skipIf(!hasTestDb)("company of the actor (Postgres)", () => {
  const { rollback } = useTestDb();

  it("uses the only membership, and answers 403 to a foreign or malformed company cookie", () =>
    rollback(async (tx) => {
      const [a, b] = await twoCompanies(tx.db);
      await addMember(tx.db, a, "one@x.co", "ADMIN");
      expect(await call(tx, "one@x.co")).toEqual({ status: 200, body: { companyId: a, role: "ADMIN" } });
      expect((await call(tx, "one@x.co", a)).status).toBe(200);
      for (const cookie of [b, "nope", ""]) {
        expect(await call(tx, "one@x.co", cookie)).toMatchObject({ status: 403, body: { code: "FORBIDDEN" } });
      }
    }));

  it("takes the role from the membership of the chosen company, and never picks one of several by itself", () =>
    rollback(async (tx) => {
      const [a, b] = await twoCompanies(tx.db);
      await addMember(tx.db, a, "two@x.co", "ADMIN");
      await addMember(tx.db, b, "two@x.co", "USER");
      expect((await call(tx, "two@x.co", a)).body.role).toBe("ADMIN");
      expect((await call(tx, "two@x.co", b)).body).toEqual({ companyId: b, role: "USER" });
      expect((await call(tx, "two@x.co", a, ["ADMIN"])).status).toBe(200);
      expect((await call(tx, "two@x.co", b, ["ADMIN"])).status).toBe(403);
      expect(await call(tx, "two@x.co")).toMatchObject({ status: 403, body: { code: "COMPANY_REQUIRED" } });
      await tx.db.update(company).set({ archivedAt: new Date() }).where(eq(company.id, b));
      expect((await call(tx, "two@x.co", b)).status).toBe(403);
      expect((await call(tx, "two@x.co")).body.companyId).toBe(a);
    }));
});

describe.skipIf(!hasTestDb)("two companies stay apart (Postgres)", () => {
  const { rollback } = useTestDb();

  it("operations and import batches", () =>
    rollback(async ({ db }) => {
      const [a, b] = await twoCompanies(db);
      const inA = testActor("p@x.co", "ADMIN", { companyId: a });
      const inB = testActor("p@x.co", "ADMIN", { companyId: b });
      const input = operationInputSchema.parse({ ...purchase, id_externo: "SHARED-1", contraparte: "Finca Tenancy" });
      const sizeOfA = (await listOperations(db, 1, inA)).total;
      const created = await createOperation(db, input, inA);

      expect((await listOperations(db, 1, inB)).items).toEqual([]);
      await expect(updateOperation(db, updateOperationInput.parse({ ...input, id: created.id }), inB)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(voidOperation(db, { id: created.id, reason: "x" }, inB)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect((await operationsRepo.activeIdsByKey(db, b, ["id:SHARED-1"])).size).toBe(0);
      // The same external id is not a duplicate in another company.
      await createOperation(db, input, inB);
      expect((await listOperations(db, 1, inA)).total).toBe(sizeOfA + 1);

      const preview = await importPreview(db, csvFile([{ ...purchase, id_externo: "BATCH-1" }]), inA);
      await expect(importConfirm(db, preview.batchId, inB)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(await importConfirm(db, preview.batchId, inA)).toEqual({ created: 1, skipped: 0 });
      expect((await listOperations(db, 1, inB)).total).toBe(1);
    }));

  it("costs, contracts, calculations, bands and settings; the jobs run for each company", () =>
    rollback(async (tx) => {
      const { db } = tx;
      await emptyPricing(tx);
      await seedMarket(tx);
      const [a, b] = await twoCompanies(db);
      await saveCosts(db, a, exampleCosts("5"), "a@x.co", at("08:00"));
      const contractA = await saveContract(db, a, { contract: intlContract }, "a@x.co", at("08:00"));

      expect(await listContracts(db, b)).toMatchObject({ contracts: [], costs: { version: 0 } });
      expect(await pricingDetail(db, b)).toMatchObject({ valueDate: null, rows: [] });
      await expect(saveContract(db, b, { contractId: contractA.contractId, contract: intlContract }, "b@x.co", at("08:00"))).rejects.toMatchObject({ code: "NOT_FOUND" });

      expect((await saveCosts(db, b, exampleCosts("20"), "b@x.co", at("08:00"))).version).toBe(1);
      await saveContract(db, b, { contract: { ...intlContract, name: "B-ONLY" } }, "b@x.co", at("08:00"));
      await saveSetting(db, b, { key: "pricing.band", value: { stepCopCarga: 10_000, publishedFr: [94], snapshotTime: "17:00" } }, "b@x.co");
      expect((await readSetting(db, a, "pricing.band")).stepCopCarga).toBe(50_000);
      expect((await getSettingsSnapshot(db, a)).history.map((h) => h.editedBy)).not.toContain("b@x.co");

      await runSnapshotJob(db, { valueDate: DAY }, at("10:00"));
      expect(await runBandJob(db, null, at("17:00"))).toEqual({ published: 2 });
      const bands = await db.select().from(userBand);
      expect(bands.map((row) => row.companyId).sort()).toEqual([a, b].sort());
      const query = { coffeeType: "pergamino_seco", fr: 94 };
      const bandA = await readUserBand(db, a, query, at("17:05"));
      const bandB = await readUserBand(db, b, query, at("17:05"));
      expect(bandA.band?.lowCopCarga).toBe(1_900_000);
      expect(bandB.band!.lowCopCarga).toBeLessThan(1_900_000);
      expect((await pricingDetail(db, a)).rows.map((r) => r.contractName)).toEqual(["CANARY-CONTRACT"]);
      expect((await pricingDetail(db, b)).rows.map((r) => r.contractName)).toEqual(["B-ONLY"]);
    }));

  it("global settings are shared, without revealing who of another company edited them", () =>
    rollback(async ({ db }) => {
      const [a, b] = await twoCompanies(db);
      await addMember(db, b, "secret-b@x.co", "ADMIN");
      await saveSetting(db, b, { key: "market.sources", value: { mode: "manual", writtenAuthorization: null, variationWarningPct: 9 } }, "secret-b@x.co");
      expect((await readSetting(db, a, "market.sources")).variationWarningPct).toBe(9);
      expect(JSON.stringify(await getSettingsSnapshot(db, a))).not.toContain("secret-b@x.co");
      expect(JSON.stringify(await getSettingsSnapshot(db, b))).toContain("secret-b@x.co");
    }));

  it("shared market data does not reveal the email of who loaded it to another company", () =>
    rollback(async ({ db }) => {
      const [a, b] = await twoCompanies(db);
      await addMember(db, b, "secret-b@x.co", "ADMIN");
      await db.delete(quote);
      await db.insert(quote).values({ indicator: "FNC_FR94", valueDate: DAY, value: "2130000", unit: "COP/carga", source: "manual", enteredBy: "secret-b@x.co" });
      await saveYieldTable(db, [{ fr: 94, kgExcelso: "93.09", kgPasilla: "8.16" }], "secret-b@x.co");
      const views = async (companyId: CompanyId) =>
        JSON.stringify([await getMarketSnapshot(db, new Date(), testActor("p@x.co", "ADMIN", { companyId })), await getCompanyCatalog(db, companyId, "ADMIN")]);
      expect(await views(a)).not.toContain("secret-b@x.co");
      expect(await views(b)).toContain("secret-b@x.co");
    }));

  it("signals.evaluate writes per active company, and an alert of one is invisible to the other", () =>
    rollback(async ({ db }) => {
      await db.delete(alert);
      await db.delete(quote);
      await db.update(company).set({ archivedAt: new Date() });
      const [a, b] = [await createTestCompany(db), await createTestCompany(db)];
      const now = new Date("2026-12-07T22:30:00Z");
      expect(await evaluateSignals(db, now)).toBe(4);
      expect(await evaluateSignals(db, now)).toBe(0);
      const ofA = await listAlerts(db, a, "p@x.co", now);
      const ofB = await listAlerts(db, b, "p@x.co", now);
      expect([ofA.current.length, ofB.current.length]).toEqual([2, 2]);
      expect(ofB.current.map((x) => x.id)).not.toContain(ofA.current[0]!.id);
      await expect(markSeen(db, b, "p@x.co", ofA.current[0]!.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await markSeen(db, a, "p@x.co", ofA.current[0]!.id);
      expect((await listAlerts(db, b, "p@x.co", now)).newCount).toBe(2);
    }));
});
