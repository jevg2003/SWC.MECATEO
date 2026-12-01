import type { ToolSet } from "ai";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { operationInputSchema } from "@/contracts/operations";
import type { CompanyId } from "@/contracts/shared/company";
import { createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "@/server/db/test-db";
import type { Db, TxContext } from "@/server/db/client";
import { createOperation } from "@/server/operations/operations";
import { purchase } from "@/server/operations/test-kit";
import { saveContract, saveCosts } from "@/server/pricing/admin";
import { runBandJob } from "@/server/pricing/jobs";
import { at, emptyPricing, exampleCosts, intlContract, nationalContract, seedMarket } from "@/server/pricing/test-fixtures";
import { ingestDocument, saveDocument } from "@/server/rag/documents";
import type { Embed } from "@/server/rag/embed";
import { evaluateSignals } from "@/server/signals/evaluate";
import { testActor } from "@/server/test-users";
import { createCoffeeTools, type CoffeeToolDeps } from "./tools";

const NOW = at("17:05");
const USER_TOOLS = ["get_alerts", "get_competition", "get_market_snapshot", "get_news", "get_operations_summary", "get_price_band", "get_price_history", "get_seasonality", "get_trm", "search_documents"];
const ADMIN_ONLY = ["get_costs_and_contracts", "get_pmp_breakdown"];

// Figures of the DEC-02 example (PMP, gross income, D, fixed costs, commission, margin) and names that must not travel.
const CANARIES = ["1920819", "2211384", "26.3", "157882", "22114", "110569", "CANARY"];
const SENSITIVE_KEYS = ["pmp", "pmpexact", "pmpcopkg", "grossincome", "saleprice", "fixedcosts", "pctcosts", "margin", "marginpct", "commission", "differential", "formula", "breakdown", "contract", "contracts", "contractid", "contractname", "cost", "costs", "costversion", "concepts", "isbandreference", "enteredby", "editedby", "createdby", "counterparty"];

const embed: Embed = async (texts) => texts.map(() => [1, ...Array<number>(383).fill(0)]);

const deps = (db: Db, news: CoffeeToolDeps["news"] = async () => ({ items: [], feeds: [], fetchedAt: NOW.toISOString() })): CoffeeToolDeps => ({
  db,
  now: () => NOW,
  news,
  embed,
});

async function run(tools: ToolSet, name: string, input: unknown = {}): Promise<string> {
  const tool = tools[name]!;
  const parsed = (tool.inputSchema as z.ZodType).parse(input);
  return JSON.stringify(await tool.execute!(parsed, { toolCallId: "t", messages: [], context: {} }));
}

const INPUTS: Record<string, unknown[]> = {
  get_price_band: [{}, { coffeeType: "pergamino_seco", fr: 94 }, { coffeeType: "pergamino_seco", fr: 94, price: "1880000" }, { coffeeType: "pergamino_seco", fr: 120 }, { coffeeType: "no_existe", fr: 94 }],
  get_price_history: [{ indicator: "FNC_FR94" }, { indicator: "TRM", days: 30 }],
  search_documents: [{ query: "¿cuál es el margen?" }],
};

const keysOf = (value: unknown, keys: string[] = []): string[] => {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (!Array.isArray(value)) keys.push(key.toLowerCase());
      keysOf(child, keys);
    }
  }
  return keys;
};

async function everyOutput(tools: ToolSet): Promise<Array<[string, string]>> {
  const outputs: Array<[string, string]> = [];
  for (const name of Object.keys(tools)) {
    for (const input of INPUTS[name] ?? [{}]) outputs.push([name, await run(tools, name, input)]);
  }
  return outputs;
}

const withoutInstants = (text: string) => text.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "");

describe("tool registration per role", () => {
  it("registers costs, contracts and PMP only for the Administrator", () => {
    const db = {} as Db;
    expect(Object.keys(createCoffeeTools(testActor("u@x.co", "USER", { loadsDailyPrice: true, isOperator: true }), deps(db))).sort()).toEqual(USER_TOOLS);
    expect(Object.keys(createCoffeeTools(testActor("a@x.co", "ADMIN"), deps(db))).sort()).toEqual([...USER_TOOLS, ...ADMIN_ONLY].sort());
  });
});

describe.skipIf(!hasTestDb)("assistant tools (Postgres, two companies)", () => {
  const { rollback } = useTestDb();

  async function price(tx: TxContext, company: CompanyId, marginPct: string, name: string) {
    await saveCosts(tx.db, company, exampleCosts(marginPct), "a@x.co", at("08:00"));
    for (const contract of [{ ...intlContract, name }, nationalContract]) await saveContract(tx.db, company, { contract }, "a@x.co", at("08:00"));
  }

  const seeded = (check: (tx: TxContext, own: CompanyId, other: CompanyId) => Promise<void>) =>
    rollback(async (tx) => {
      await emptyPricing(tx);
      await seedMarket(tx);
      const own = await initialCompanyId(tx.db);
      const other = await createTestCompany(tx.db);
      await price(tx, own, "5", "CANARY-OWN-CONTRACT");
      await price(tx, other, "20", "CANARY-OTHER-CONTRACT");
      await runBandJob(tx.db, null, at("17:00"));
      await createOperation(tx.db, operationInputSchema.parse({ ...purchase, contraparte: "CANARY-FARMER" }), testActor("a@x.co", "ADMIN", { companyId: own }));
      await evaluateSignals(tx.db, at("17:30"));
      await addDocument(tx, own, "CANARY-ADMIN-DOC margen 26.3", "ADMIN");
      await addDocument(tx, own, "Manual de acopio", "ALL");
      await check(tx, own, other);
    });

  async function addDocument(tx: TxContext, company: CompanyId, text: string, audience: "ADMIN" | "ALL") {
    const file = { title: `${text.slice(0, 20)}.txt`, mime: "text/plain", bytes: Buffer.from(text), audience };
    const { id } = await saveDocument(tx.db, testActor("a@x.co", "ADMIN", { companyId: company }), file);
    await ingestDocument((work) => work(tx.db), id, embed);
  }

  const ids = async (tx: TxContext, company: CompanyId) =>
    (await tx.executeSql("select id::text from alert where company_id = $1 union select contract_id::text from sale_contract where company_id = $1", [company])).rows.map((row) => (row as { id: string }).id);

  it("no output of any USER tool carries cost, margin, contract or exact PMP", () =>
    seeded(async (tx, own) => {
      const admin = createCoffeeTools(testActor("a@x.co", "ADMIN", { companyId: own }), deps(tx.db));
      // The canaries really are reachable by the Administrator.
      expect(await run(admin, "get_pmp_breakdown")).toContain("1920819");
      expect(await run(admin, "get_costs_and_contracts")).toContain("CANARY-OWN-CONTRACT");
      const found = JSON.parse(await run(admin, "search_documents", { query: "margen" }));
      expect(found.data.passages).toContainEqual({ title: "CANARY-ADMIN-DOC mar.txt", uploadedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), text: "CANARY-ADMIN-DOC margen 26.3" });

      const user = createCoffeeTools(testActor("u@x.co", "USER", { companyId: own, loadsDailyPrice: true }), deps(tx.db));
      const outputs = await everyOutput(user);
      for (const [name, text] of outputs) {
        expect([name, CANARIES.filter((canary) => withoutInstants(text).includes(canary))]).toEqual([name, []]);
        expect([name, keysOf(JSON.parse(text)).filter((key) => SENSITIVE_KEYS.includes(key))]).toEqual([name, []]);
      }
      expect(outputs.find(([name, text]) => name === "get_price_band" && text.includes('"lowCopCarga":1900000'))).toBeDefined();
      expect(JSON.parse(await run(user, "get_operations_summary")).data.totals).toHaveLength(1);
      expect(await run(user, "search_documents", { query: "margen" })).toContain("Manual de acopio");
    }));

  it("no tool of one company returns anything of another, for either role", () =>
    seeded(async (tx, own, other) => {
      const foreign = await ids(tx, own);
      expect(foreign.length).toBeGreaterThanOrEqual(3);
      for (const role of ["ADMIN", "USER"] as const) {
        const tools = createCoffeeTools(testActor("b@x.co", role, { companyId: other }), deps(tx.db));
        for (const [name, text] of await everyOutput(tools)) {
          const leaked = [...foreign, "CANARY-OWN-CONTRACT", "CANARY-FARMER", "CANARY-ADMIN-DOC", "Manual de acopio", "1920819"].filter((canary) => withoutInstants(text).includes(canary));
          expect([name, role, leaked]).toEqual([name, role, []]);
        }
        expect(JSON.parse(await run(tools, "get_operations_summary")).status).toBe("empty");
      }
    }));

  it("an internal failure reaches the model as a generic message", () =>
    seeded(async (tx, own) => {
      await tx.executeSql("delete from user_band");
      await tx.executeSql(`update cost_structure set value = '{"marginPct":"26.3"}'::jsonb`);
      const user = createCoffeeTools(testActor("u@x.co", "USER", { companyId: own }), deps(tx.db));
      expect(JSON.parse(await run(user, "get_price_band", { coffeeType: "pergamino_seco", fr: 94 }))).toEqual({ status: "error", message: "No pude consultar estos datos." });
    }));

  it("news carry headlines and links, with their source", () =>
    rollback(async (tx) => {
      const news = async () => ({
        items: [{ id: "n", title: "Cosecha cafetera crece", url: "https://example.co/n", outlet: "Portafolio", publishedAt: NOW.toISOString(), via: "rss" as const, feedId: "portafolio" }],
        feeds: [],
        fetchedAt: NOW.toISOString(),
      });
      const tools = createCoffeeTools(testActor("u@x.co", "USER", { companyId: await initialCompanyId(tx.db) }), deps(tx.db, news));
      expect(JSON.parse(await run(tools, "get_news")).data.items).toEqual([{ title: "Cosecha cafetera crece", outlet: "Portafolio", publishedAt: NOW.toISOString(), url: "https://example.co/n" }]);
    }));
});
