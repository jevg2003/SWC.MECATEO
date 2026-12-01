import { describe, expect, it } from "vitest";
import type { z } from "zod";
import * as catalog from "./catalog/endpoints";
import { parseEnv } from "./env";
import { defineEndpoint, type EndpointSpec } from "./http/define-endpoint";
import { saveDailyQuotesEndpoint } from "./market/endpoints";
import { saveSettingEndpoint } from "./settings/endpoints";
import { testUser } from "./test-users";

const ORIGIN = "https://swc.example.co";
const base = { NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN };

/** A company ADMIN who also loads the daily price, but is not a platform operator. Nothing here reaches a database. */
async function asCompanyAdmin(spec: unknown, body: unknown, operators = "operator@x.co") {
  const handler = defineEndpoint(spec as EndpointSpec<z.ZodType, { ADMIN: z.ZodType }>, {
    env: parseEnv({ ...base, PLATFORM_OPERATOR_EMAILS: operators }),
    findUserByEmail: async () => testUser("admin@x.co", "ADMIN", { loadsDailyPrice: true }),
  });
  const response = await handler(
    new Request(`${ORIGIN}/api/x`, {
      method: "POST",
      headers: { "x-access-email": "admin@x.co", origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return { status: response.status, body: (await response.json()) as { code?: string } };
}

const GLOBAL_WRITES: [string, unknown, unknown][] = [
  ["daily quotes", saveDailyQuotesEndpoint, { valueDate: "2026-11-30", fncFr94: "2130000", kcClose: "268.20", pasilla: "12000" }],
  ["create coffee type", catalog.createCoffeeTypeEndpoint, { code: "nuevo", name: "Nuevo" }],
  ["update coffee type", catalog.updateCoffeeTypeEndpoint, { code: "excelso", name: "Excelso", active: false }],
  ["delete coffee type", catalog.deleteCoffeeTypeEndpoint, { code: "excelso" }],
  ["create unit", catalog.createUnitEndpoint, { code: "u1", name: "U", kgPerUnit: "1", onlyCoffeeType: null }],
  ["update unit", catalog.updateUnitEndpoint, { code: "kg", name: "Kg", active: false }],
  ["delete unit", catalog.deleteUnitEndpoint, { code: "kg" }],
  ["yield table", catalog.saveYieldTableEndpoint, { rows: [{ fr: 94, kgExcelso: "93.09", kgPasilla: "8.16" }] }],
  ["market sources", saveSettingEndpoint, { key: "market.sources", value: {} }],
];

describe("global data is written only by a platform operator", () => {
  it.each(GLOBAL_WRITES)("%s: a company ADMIN gets 403", async (_name, spec, body) => {
    expect(await asCompanyAdmin(spec, body)).toMatchObject({ status: 403, body: { code: "FORBIDDEN" } });
  });
});

describe("PLATFORM_OPERATOR_EMAILS", () => {
  it("defaults to BOOTSTRAP_ADMIN_EMAILS when unset or empty, and replaces it when set", () => {
    const boot = { ...base, BOOTSTRAP_ADMIN_EMAILS: "boot@x.co" };
    expect(parseEnv(boot).PLATFORM_OPERATOR_EMAILS).toEqual(["boot@x.co"]);
    expect(parseEnv({ ...boot, PLATFORM_OPERATOR_EMAILS: "" }).PLATFORM_OPERATOR_EMAILS).toEqual(["boot@x.co"]);
    expect(parseEnv({ ...boot, PLATFORM_OPERATOR_EMAILS: "op@x.co" }).PLATFORM_OPERATOR_EMAILS).toEqual(["op@x.co"]);
    expect(parseEnv(base).PLATFORM_OPERATOR_EMAILS).toEqual([]);
  });
});
