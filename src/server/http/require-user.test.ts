import { describe, expect, it } from "vitest";
import { dailyQuotesInput } from "@/contracts/shared/market";
import type { AppUser } from "../context";
import type { Env } from "../env";
import { testUser } from "../test-users";
import { requireRegistered } from "./require-user";

const env = { PLATFORM_OPERATOR_EMAILS: [] as string[] } as Env;
const request = new Request("http://localhost/api/news", { headers: { "x-access-email": "a@example.com" } });
const user: AppUser = testUser("a@example.com", "USER");

describe("requireRegistered", () => {
  it.each([null, { ...user, active: false }, { ...user, memberships: [] }])("answers 403 PENDING_REGISTRATION for %o", async (found) => {
    const denied = await requireRegistered(request, { env, findUserByEmail: async () => found });
    expect(denied?.status).toBe(403);
    expect(await denied?.json()).toEqual({ code: "PENDING_REGISTRATION", message: "Pendiente de alta" });
  });

  it("answers 403 to the cookie of a company the person does not belong to", async () => {
    const foreign = new Request(request.url, { headers: { "x-access-email": "a@example.com", cookie: "swc-company=00000000-0000-4000-8000-000000000000" } });
    const denied = await requireRegistered(foreign, { env, findUserByEmail: async () => user });
    expect(denied?.status).toBe(403);
    expect(await denied?.json()).toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets a registered user through", async () => {
    expect(await requireRegistered(request, { env, findUserByEmail: async () => user })).toBeNull();
  });
});

describe("daily quote prices", () => {
  it.each(["fncFr94", "kcClose", "pasilla"])("rejects a zero %s", (field) => {
    for (const zero of ["0", "0.00"]) {
      const input = { valueDate: "2026-11-30", fncFr94: "2130000", kcClose: "268.20", pasilla: "12000", confirm: true, [field]: zero };
      const parsed = dailyQuotesInput.safeParse(input);
      expect(parsed.error?.issues.map((issue) => issue.path[0])).toContain(field);
    }
  });
});
