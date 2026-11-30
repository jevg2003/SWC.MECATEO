import { describe, expect, it } from "vitest";
import { dailyQuotesInput } from "@/contracts/shared/market";
import type { AppUser } from "../context";
import type { Env } from "../env";
import { requireRegistered } from "./require-user";

const env = {} as Env;
const request = new Request("http://localhost/api/news", { headers: { "x-access-email": "a@example.com" } });
const user: AppUser = { email: "a@example.com", role: "USER", active: true, loadsDailyPrice: false };

describe("requireRegistered", () => {
  it.each([null, { ...user, active: false }])("answers 403 PENDING_REGISTRATION for %o", async (found) => {
    const denied = await requireRegistered(request, { env, findUserByEmail: async () => found });
    expect(denied?.status).toBe(403);
    expect(await denied?.json()).toEqual({ code: "PENDING_REGISTRATION", message: "Pendiente de alta" });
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
