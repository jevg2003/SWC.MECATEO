import { describe, expect, it } from "vitest";
import { COMPANY_HEADER } from "@/lib/company-header";
import type { AppUser } from "./context";
import { resolveActor } from "./context";
import type { Env } from "./env";

const env = { PLATFORM_OPERATOR_EMAILS: [] } as unknown as Env;
const user = { email: "a@x.co", active: true, memberships: [{ companyId: "a", role: "ADMIN", loadsDailyPrice: false }] } as unknown as AppUser;
const ask = (headers: Record<string, string>) => resolveActor(new Headers({ "x-access-email": "a@x.co", cookie: "swc-company=a", ...headers }), env, async () => user);

describe("company the screen shows", () => {
  it("refuses a request whose screen shows another company than the cookie", async () => {
    expect(await ask({ [COMPANY_HEADER]: "b" })).toMatchObject({ type: "denied", denial: { status: 409, code: "COMPANY_CHANGED" } });
  });

  it.each([{ [COMPANY_HEADER]: "a" }, {} as Record<string, string>])("lets %o through", async (headers) => {
    expect(await ask(headers)).toMatchObject({ type: "actor" });
  });
});
