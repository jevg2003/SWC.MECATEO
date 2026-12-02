import "@/lib/zod-config";
import { z } from "zod";
import { activeCompanyInput, createCompanyInput, createCompanyOutput, myCompaniesOutput } from "@/contracts/companies";
import { AppError } from "@/contracts/shared/errors";
import { resolveModel } from "@/infrastructure/ai/model";
import { handleOnboarding, type OnboardingDeps } from "@/infrastructure/ai/onboarding";
import { assertOperator, COMPANY_COOKIE } from "../context";
import type { Db } from "../db/client";
import { catalogOptions, companiesOf, createCompany } from "../db/company-profile-repository";
import { requireAccount, type Account, type AccountDeps } from "../http/account";
import { fail, NO_STORE, readInput } from "../http/define-endpoint";
import { loggable } from "../log-error";

export interface CompaniesDeps extends AccountDeps {
  transaction: <T>(work: (db: Db) => Promise<T>) => Promise<T>;
}

async function defaultDeps(): Promise<CompaniesDeps> {
  const [{ getEnv }, { findRegisteredUser }, { getPool, inTransaction }] = await Promise.all([
    import("../env"),
    import("../users"),
    import("../db/client"),
  ]);
  return { env: getEnv(), findUserByEmail: findRegisteredUser, transaction: (work) => inTransaction(getPool(), ({ db }) => work(db)) };
}

/** Which of the person's companies the cookie selects. A foreign cookie selects none; several without one, none. */
const selected = (request: Request, ids: string[]): string | null => {
  const found = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COMPANY_COOKIE}=`));
  if (found === undefined) return ids.length === 1 ? ids[0]! : null;
  const wanted = found.slice(COMPANY_COOKIE.length + 1);
  return ids.includes(wanted) ? wanted : null;
};

const companyCookie = (companyId: string, origin: string) =>
  `${COMPANY_COOKIE}=${companyId}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${origin.startsWith("https:") ? "; Secure" : ""}`;

interface Reply {
  body: unknown;
  /** Company to leave selected in the cookie. */
  select?: string;
}

function accountRoute(name: string, work: (request: Request, account: Account, deps: CompaniesDeps) => Promise<Reply | Response>) {
  return (deps?: CompaniesDeps) => async (request: Request) => {
    try {
      const resolved = deps ?? (await defaultDeps());
      const account = await requireAccount(request, resolved);
      if (account instanceof Response) return account;
      const reply = await work(request, account, resolved);
      if (reply instanceof Response) return reply;
      const headers: Record<string, string> = { ...NO_STORE };
      if (reply.select) headers["Set-Cookie"] = companyCookie(reply.select, resolved.env.APP_ORIGIN);
      return Response.json(reply.body, { headers });
    } catch (error) {
      if (error instanceof AppError) return fail(error.code === "FORBIDDEN" ? 403 : 409, error.code, error.message);
      console.error(`[endpoint ${name}]`, loggable(error));
      return fail(500, "INTERNAL", "Error interno");
    }
  };
}

async function parse<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S> | Response> {
  const parsed = schema.safeParse(await readInput(request).catch(() => undefined));
  return parsed.success ? parsed.data : fail(400, "INVALID_INPUT", "Datos no válidos", { fields: z.flattenError(parsed.error).fieldErrors });
}

export const myCompaniesRoute = accountRoute("companies.mine", async (request, account, deps) =>
  deps.transaction(async (db) => {
    const companies = await companiesOf(db, account.email);
    const options = account.isOperator ? await catalogOptions(db) : { coffeeTypes: [], units: [] };
    const activeCompanyId = selected(request, companies.map((item) => item.id));
    return { body: myCompaniesOutput.parse({ companies, activeCompanyId, canCreate: account.isOperator, ...options }) };
  }),
);

export const createCompanyRoute = accountRoute("companies.create", async (request, account, deps) => {
  // Checked before reading the body: only a platform operator may create a company.
  assertOperator(account);
  const input = await parse(request, createCompanyInput);
  if (input instanceof Response) return input;
  const companyId = await deps.transaction((db) => createCompany(db, input, account.email));
  return { body: createCompanyOutput.parse({ companyId }), select: companyId };
});

export const activeCompanyRoute = accountRoute("companies.activate", async (request, account) => {
  const input = await parse(request, activeCompanyInput);
  if (input instanceof Response) return input;
  if (!account.user?.memberships.some((m) => m.companyId === input.companyId)) throw new AppError("FORBIDDEN", "Sin acceso a esta empresa");
  return { body: createCompanyOutput.parse({ companyId: input.companyId }), select: input.companyId };
});

/** The onboarding questions cost money with a key set, and only who may create a company needs them. */
export const onboardingRoute = (deps?: CompaniesDeps, ai?: OnboardingDeps) =>
  accountRoute("companies.onboarding", async (request, account) => {
    assertOperator(account);
    return handleOnboarding(request, ai ?? { resolve: () => resolveModel(process.env) });
  })(deps);
