import { readdirSync, existsSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { operationInputSchema } from "@/contracts/operations";
import type { CompanyId } from "@/contracts/shared/company";
import type { TxContext } from "../db/client";
import { createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { operationEndpoints } from "../operations/endpoints";
import { createOperation } from "../operations/operations";
import { purchase } from "../operations/test-kit";
import { evaluateSignals } from "../signals/evaluate";
import { TEST_COMPANY, testActor, testUser } from "../test-users";
import { parseEnv } from "../env";
import { defineEndpoint, type EndpointSpec } from "../http/define-endpoint";
import { pricingDetail, saveContract, saveCosts } from "./admin";
import { runBandJob } from "./jobs";
import { at, DAY, emptyPricing, exampleCosts, intlContract, nationalContract, seedMarket } from "./test-fixtures";

/** F4-5: nothing a USER can reach carries the contract, costs, margin or the exact price. */

// `company` is the one the caller of the next request belongs to.
const state = vi.hoisted(() => ({ tx: undefined as TxContext | undefined, company: undefined as CompanyId | undefined, pool: { leakTest: true } }));
// Handlers run on the test transaction, so the seeded canaries are visible and rolled back afterwards.
vi.mock("../db/client", async (original) => {
  const real = await original<typeof import("../db/client")>();
  return {
    ...real,
    getDb: () => state.tx!.db,
    getPool: () => state.pool,
    inTransaction: (pool: unknown, fn: (tx: TxContext) => Promise<unknown>, options?: object) =>
      pool === state.pool ? fn(state.tx!) : real.inTransaction(pool as never, fn, options),
  };
});
vi.mock("../jobs/boss", () => ({ getBoss: async () => ({ send: async () => null }) }));

const S = 50_000;
const ORIGIN = "https://swc.example.co";
// Figures of the DEC-02 example behind the seeded band: PMP, gross income, D, fixed costs, commission, margin.
const CANARIES = ["1920819", "1.920.819", "2211384", "2.211.384", "26.3", "26,3", "157882", "157.882", "22114", "22.114", "110569", "110.569", "73517", "73.517", "CANARY"];
const SENSITIVE_KEYS = new Set(
  ["pmp", "pmpExact", "pmpCopKg", "grossIncome", "salePrice", "pasillaIncome", "fixedCosts", "pctCosts", "margin", "marginPct", "commission", "differential", "formula", "breakdown", "contract", "contracts", "contractId", "contractName", "contractVersion", "cost", "costs", "costVersion", "concepts", "isReference", "isBandReference", "inputs", "quoteVersions", "missing", "detail", "counterparty", "ownCosts"].map((k) => k.toLowerCase()),
);

type Spec = EndpointSpec<never, Record<string, never>>;
const isSpec = (value: unknown): value is Spec =>
  typeof value === "object" && value !== null && "name" in value && "roles" in value && "input" in value && "output" in value && "handler" in value;

const SERVER = resolve(__dirname, "..");
/** Every endpoint spec of the server: the registry is the code itself, so a new one cannot be forgotten. */
async function allSpecs(): Promise<Spec[]> {
  const dirs = readdirSync(SERVER).filter((dir) => existsSync(join(SERVER, dir, "endpoints.ts")));
  const modules = await Promise.all(dirs.map((dir) => import(/* @vite-ignore */ join(SERVER, dir, "endpoints.ts"))));
  return modules.flatMap((m) => Object.values(m)).filter(isSpec);
}

const missingUserSchema = (specs: Spec[]) => specs.filter((s) => s.roles.includes("USER") && !(s.output as { USER?: unknown }).USER).map((s) => s.name);

/** Valid inputs per endpoint; anything not listed is called with `{}`. */
const VALID: Record<string, unknown[]> = {
  "pricing.band": [
    { coffeeType: "pergamino_seco", fr: 94 },
    ...["1840000", "1880000", "1910000"].map((price) => ({ coffeeType: "pergamino_seco", fr: 94, price })),
  ],
  "history.series": [{ indicator: "FNC_FR94" }, {}],
  "quotes.saveDaily": [{ valueDate: DAY, fncFr94: "2130000", kcClose: "268.2", pasilla: "12000", confirm: true }],
  "alerts.markSeen": [{ alertId: "00000000-0000-4000-8000-000000000000" }],
};
const INVALID = [{ contract: intlContract, date: DAY }, { coffeeType: "pergamino_seco", fr: 94, contractId: "x", date: DAY }, { coffeeType: "pergamino_seco", fr: 200, price: "abc" }];

const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });
const as = (role: "ADMIN" | "USER") => ({
  env,
  // loads_daily_price on: the widest USER there is.
  findUserByEmail: async () => testUser("u@x.co", role, { loadsDailyPrice: true, companyId: state.company ?? TEST_COMPANY }),
});

async function call(spec: Spec, input: unknown, role: "ADMIN" | "USER" = "USER") {
  const request = new Request(`${ORIGIN}/api/x`, {
    method: "POST",
    headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "u@x.co" },
    body: JSON.stringify(input),
  });
  await state.tx!.executeSql("savepoint leak");
  const response = await defineEndpoint(spec, as(role))(request);
  await state.tx!.executeSql(response.ok ? "release savepoint leak" : "rollback to savepoint leak");
  return { status: response.status, text: await response.text() };
}

// Timestamps contain fragments such as "26.3" in their seconds.
const withoutInstants = (text: string) => text.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "");

function keysAndBands(value: unknown, keys: string[] = [], bands: Record<string, number>[] = []) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (!Array.isArray(value)) keys.push(key);
      if (key === "band" && child) bands.push(child as Record<string, number>);
      keysAndBands(child, keys, bands);
    }
  }
  return { keys, bands };
}

function expectClean(name: string, text: string) {
  const body = withoutInstants(text);
  expect(CANARIES.filter((canary) => body.includes(canary)), `${name} leaks a canary: ${body}`).toEqual([]);
  const { keys, bands } = keysAndBands(JSON.parse(text));
  expect(keys.filter((key) => SENSITIVE_KEYS.has(key.toLowerCase())), `${name} has a sensitive key: ${body}`).toEqual([]);
  for (const band of bands) {
    expect([band.lowCopCarga! % S, band.highCopCarga! % S]).toEqual([0, 0]);
    expect([band.lowCopKg, band.highCopKg]).toEqual([band.lowCopCarga! / 125, band.highCopCarga! / 125]);
  }
  return bands.length;
}

describe("F4-5 leak contract", () => {
  it("every endpoint that allows USER declares a USER schema (and a missing one is detected)", async () => {
    const specs = await allSpecs();
    expect(specs.map((s) => s.name)).toEqual(expect.arrayContaining(["pricing.band", "pricing.options", "pricing.detail", "market.snapshot"]));
    expect(missingUserSchema(specs)).toEqual([]);
    expect(missingUserSchema([{ ...specs[0]!, name: "bad", roles: ["USER"], output: {} as never }])).toEqual(["bad"]);
  });

  it("every pricing endpoint with figures is Administrator-only", async () => {
    const open = (await allSpecs()).filter((s) => s.name.startsWith("pricing.") && s.roles.includes("USER")).map((s) => s.name);
    expect(open.sort()).toEqual(["pricing.band", "pricing.options"]);
  });

  it("every API route is built from an endpoint spec or is a known route without pricing data", () => {
    const api = resolve(SERVER, "../app/api");
    const routes = (readdirSync(api, { recursive: true }) as string[]).filter((file) => file.endsWith("route.ts")).map((file) => file.split(sep).join("/"));
    const other = routes.filter((file) => !/from "@\/server\/[\w-]+\/endpoints"/.test(readFileSync(join(api, file), "utf8")));
    // The assistant reads through its own per-role tools: see infrastructure/ai/tools.test.ts.
    // assistant/attachment only returns the text of the file the caller sent: it reads nothing of the company.
    expect(other.sort()).toEqual(["_probe/route.ts", "assistant/attachment/route.ts", "chat/route.ts", "fuentes/route.ts", "news/route.ts"]);
    for (const file of other) expect(readFileSync(join(api, file), "utf8")).not.toMatch(/pricing/);
  });
});

describe.skipIf(!hasTestDb)("F4-5 leak contract (Postgres)", () => {
  const { rollback } = useTestDb();
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at("17:05"));
  });
  afterAll(() => vi.useRealTimers());

  async function run(seed: (tx: TxContext) => Promise<void>, check: () => Promise<void>) {
    const logged: unknown[] = [];
    const spies = (["log", "warn", "error"] as const).map((level) => vi.spyOn(console, level).mockImplementation((...args) => void logged.push(args.map(String))));
    try {
      await rollback(async (tx) => {
        state.tx = tx;
        state.company = await initialCompanyId(tx.db);
        await seed(tx);
        await check();
      });
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
    expect(CANARIES.filter((canary) => withoutInstants(JSON.stringify(logged)).includes(canary))).toEqual([]);
  }

  async function userSweep(inputs: (name: string) => unknown[]) {
    let bands = 0;
    for (const spec of (await allSpecs()).filter((s) => s.roles.includes("USER"))) {
      for (const input of inputs(spec.name)) bands += expectClean(spec.name, (await call(spec, input)).text);
    }
    return bands;
  }

  /** A contract with a client and costs of its own, priced above the others so the band stays the same. */
  const ownContract = {
    ...intlContract,
    name: "CANARY-OWN",
    counterparty: "CANARY-CLIENT",
    costs: { concepts: [{ concept: "CERTIFICATION" as const, appliesTo: ["INTERNATIONAL" as const], cost: { mode: "FIXED" as const, value: "73517", unit: "COP_CARGA" as const } }, ...exampleCosts().concepts], marginPct: "1" },
  };

  async function price(tx: TxContext, company: CompanyId, marginPct: string, contracts = [intlContract, nationalContract, ownContract]) {
    await saveCosts(tx.db, company, exampleCosts(marginPct), "a@x.co", at("08:00"));
    for (const contract of contracts) await saveContract(tx.db, company, { contract }, "a@x.co", at("08:00"));
  }

  /** The caller's company, plus a second one with figures of its own. */
  const seeded = async (tx: TxContext) => {
    await emptyPricing(tx);
    await seedMarket(tx);
    await price(tx, state.company!, "5");
    await price(tx, await createTestCompany(tx.db), "20", [{ ...intlContract, name: "CANARY-OTHER-COMPANY" }]);
    await runBandJob(tx.db, null, at("17:00"));
  };

  it("successful and invalid requests of a USER", () =>
    run(seeded, async () => {
      // The canaries really are in the database: the Administrator sees them.
      expect(JSON.stringify(await pricingDetail(state.tx!.db, state.company!))).toContain("1920819");

      const specs = await allSpecs();
      const band = specs.find((s) => s.name === "pricing.band")!;
      const ok = await call(band, { coffeeType: "pergamino_seco", fr: 94, price: "1880000" });
      expect(JSON.parse(ok.text)).toEqual({ date: DAY, status: "OK", light: "YELLOW", band: { lowCopCarga: 1_900_000, highCopCarga: 1_950_000, lowCopKg: 15_200, highCopKg: 15_600 } });

      expect(await userSweep((name) => VALID[name] ?? [{}])).toBeGreaterThanOrEqual(4);
      await userSweep(() => [...INVALID, null]);
      expect((await call(band, { coffeeType: "pergamino_seco", fr: 94, date: DAY })).status).toBe(400);
    }));

  it("a USER gets 403 and nothing else from the Administrator endpoints", () =>
    run(seeded, async () => {
      for (const spec of (await allSpecs()).filter((s) => !s.roles.includes("USER"))) {
        const response = await call(spec, {});
        expect([spec.name, response.status]).toEqual([spec.name, 403]);
        expectClean(spec.name, response.text);
      }
    }));

  it("empty dependencies: no data, no TRM and an incomplete structure", () =>
    run(emptyPricing, async () => {
      await userSweep((name) => VALID[name] ?? [{}]);
      await state.tx!.executeSql("delete from quote");
      await saveCosts(state.tx!.db, state.company!, exampleCosts(null), "a@x.co", at("08:00"));
      await seedMarket(state.tx!, { trm: null });
      await saveContract(state.tx!.db, state.company!, { contract: { ...intlContract, active: false } }, "a@x.co", at("08:00"));
      await userSweep((name) => VALID[name] ?? [{}]);
    }));

  it("nothing of one company reaches the Administrator or the User of another", () =>
    run(
      async (tx) => {
        await emptyPricing(tx);
        await seedMarket(tx);
        const owner = state.company!;
        await price(tx, owner, "5");
        await runBandJob(tx.db, null, at("17:00"));
        await createOperation(tx.db, operationInputSchema.parse({ ...purchase, contraparte: "CANARY-FARMER" }), testActor("a@x.co", "ADMIN", { companyId: owner }));
        await evaluateSignals(tx.db, at("17:30"));
      },
      async () => {
        const owner = state.company!;
        const ids = (await state.tx!.executeSql("select id::text from alert where company_id = $1 union select contract_id::text from sale_contract where company_id = $1", [owner])).rows.map((row) => (row as { id: string }).id);
        expect(ids.length).toBeGreaterThanOrEqual(4);
        state.company = await createTestCompany(state.tx!.db);
        const specs = [...(await allSpecs()), ...(Object.values(operationEndpoints()) as unknown as Spec[])];
        for (const role of ["ADMIN", "USER"] as const) {
          for (const spec of specs.filter((s) => s.roles.includes(role))) {
            for (const input of VALID[spec.name] ?? [{}]) {
              const { status, text } = await call(spec, input, role);
              const body = withoutInstants(text);
              expect([spec.name, status < 500]).toEqual([spec.name, true]);
              expect([...CANARIES, ...ids].filter((canary) => body.includes(canary)), `${spec.name} as ${role}: ${body}`).toEqual([]);
            }
          }
        }
      },
    ));

  it("an internal failure stays opaque for a USER", () =>
    run(seeded, async () => {
      await state.tx!.executeSql("delete from user_band");
      await state.tx!.executeSql(`update cost_structure set value = '{"marginPct":"26.3"}'::jsonb`);
      const band = (await allSpecs()).find((s) => s.name === "pricing.band")!;
      const response = await call(band, { coffeeType: "pergamino_seco", fr: 94 });
      expect(response).toEqual({ status: 500, text: JSON.stringify({ code: "INTERNAL", message: "Error interno" }) });
    }));
});
