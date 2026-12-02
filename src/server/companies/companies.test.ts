import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createCompanyInput } from "@/contracts/companies";
import { emptyProfile } from "@/core/company/profile";
import { COMPANY_COOKIE } from "../context";
import { findAppUserByEmail } from "../db/app-user-repository";
import type { TxContext } from "../db/client";
import { auditLog, company, companyCoffeeType, companyMember } from "../db/schema";
import { addMember, createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { parseEnv } from "../env";
import { activeCompanyRoute, createCompanyRoute, myCompaniesRoute, onboardingRoute, type CompaniesDeps } from "./endpoints";

const ORIGIN = "https://swc.example.co";
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN, PLATFORM_OPERATOR_EMAILS: "Op@x.co" });
const body = createCompanyInput.parse({ name: "Cafés del Valle", brand: "", profile: { ...emptyProfile(), coffeeTypes: ["excelso", "no-existe"] } });

const depsOf = (tx: TxContext): CompaniesDeps => ({
  env,
  findUserByEmail: (email) => findAppUserByEmail(tx.db, email),
  transaction: (work) => work(tx.db),
});

const request = (email: string, init: { body?: unknown; cookie?: string; origin?: string } = {}) =>
  new Request(`${ORIGIN}/api/companies`, {
    method: init.body === undefined ? "GET" : "POST",
    headers: {
      "x-access-email": email,
      origin: init.origin ?? ORIGIN,
      "content-type": "application/json",
      ...(init.cookie ? { cookie: `${COMPANY_COOKIE}=${init.cookie}` } : {}),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });

describe.skipIf(!hasTestDb)("companies on the server (Postgres)", () => {
  const { rollback } = useTestDb();

  it("only a platform operator creates a company, and becomes its ADMIN", () =>
    rollback(async (tx) => {
      const deps = depsOf(tx);
      await addMember(tx.db, await initialCompanyId(tx.db), "admin@x.co", "ADMIN");
      for (const email of ["admin@x.co", "nobody@x.co"]) {
        expect((await createCompanyRoute(deps)(request(email, { body }))).status).toBe(403);
      }
      expect((await createCompanyRoute(deps)(request("op@x.co", { body, origin: "https://evil.co" }))).status).toBe(403);
      expect(await tx.db.select().from(company).where(eq(company.name, body.name))).toHaveLength(0);

      const response = await createCompanyRoute(deps)(request("op@x.co", { body }));
      expect(response.status).toBe(200);
      const { companyId } = (await response.json()) as { companyId: string };
      expect(response.headers.get("set-cookie")).toContain(`${COMPANY_COOKIE}=${companyId}`);
      expect(response.headers.get("set-cookie")).toContain("HttpOnly");
      const members = await tx.db.select().from(companyMember).where(eq(companyMember.companyId, companyId as never));
      expect(members).toMatchObject([{ email: "op@x.co", role: "ADMIN", active: true }]);
      const types = await tx.db.select().from(companyCoffeeType).where(eq(companyCoffeeType.companyId, companyId as never));
      expect(types.map((row) => row.code)).toEqual(["excelso"]);
      expect(await tx.db.select().from(auditLog).where(eq(auditLog.companyId, companyId as never))).toHaveLength(1);
    }));

  it("lists only the person's companies and refuses to activate a foreign one", () =>
    rollback(async (tx) => {
      const deps = depsOf(tx);
      const own = await createTestCompany(tx.db);
      const foreign = await createTestCompany(tx.db);
      await addMember(tx.db, own, "u@x.co", "USER");

      const mine = (await (await myCompaniesRoute(deps)(request("u@x.co"))).json()) as { companies: { id: string }[] };
      expect(mine).toMatchObject({ activeCompanyId: own, canCreate: false, coffeeTypes: [], units: [] });
      expect(mine.companies.map((item) => item.id)).toEqual([own]);
      // A cookie of a foreign company selects nothing: it never falls back to another one.
      expect(await (await myCompaniesRoute(deps)(request("u@x.co", { cookie: foreign }))).json()).toMatchObject({ activeCompanyId: null });

      const refused = await activeCompanyRoute(deps)(request("u@x.co", { body: { companyId: foreign } }));
      expect(refused.status).toBe(403);
      expect(refused.headers.get("set-cookie")).toBeNull();
      const accepted = await activeCompanyRoute(deps)(request("u@x.co", { body: { companyId: own } }));
      expect(accepted.headers.get("set-cookie")).toContain(`${COMPANY_COOKIE}=${own}`);
    }));

  it("asks the onboarding AI only for a platform operator", () =>
    rollback(async (tx) => {
      const deps = depsOf(tx);
      await addMember(tx.db, await initialCompanyId(tx.db), "admin@x.co", "ADMIN");
      const ask = { seed: { name: "Acme" }, block: "empresa", answers: [] };
      const run = (email: string) => onboardingRoute(deps, { resolve: () => ({ ok: false, message: "sin clave" }) })(request(email, { body: ask }));
      expect((await run("admin@x.co")).status).toBe(403);
      const response = await run("op@x.co");
      expect(await response.json()).toMatchObject({ source: "fallback", notice: { code: "ai_not_configured" } });
    }));

  it("answers 403 to an unregistered person", () =>
    rollback(async (tx) => {
      const response = await myCompaniesRoute(depsOf(tx))(request("nobody@x.co"));
      expect(response.status).toBe(403);
    }));
});
