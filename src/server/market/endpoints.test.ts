import { describe, expect, it } from "vitest";
import type { AppUser } from "../context";
import { testUser } from "../test-users";
import { parseEnv } from "../env";
import { defineEndpoint, type EndpointDeps } from "../http/define-endpoint";
import { saveDailyQuotesEndpoint } from "./endpoints";

const ORIGIN = "https://swc.example.co";
const users: Record<string, AppUser> = {
  "user@x.co": testUser("user@x.co", "USER"),
};
const deps: EndpointDeps = {
  env: parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN }),
  findUserByEmail: async (email) => users[email] ?? null,
};
const post = (email: string) =>
  new Request(`${ORIGIN}/api/quotes`, {
    method: "POST",
    headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": email },
    body: JSON.stringify({ valueDate: "2026-11-30", fncFr94: "2130000", kcClose: "380.5", pasilla: "9000" }),
  });

describe("quotes.saveDaily endpoint guards", () => {
  const handler = defineEndpoint(saveDailyQuotesEndpoint, deps);

  it("answers 403 to someone who is not a platform operator", async () => {
    const res = await handler(post("user@x.co"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "FORBIDDEN", message: "Solo el operador de la plataforma puede hacer este cambio" });
  });

  it("answers 403 Pendiente de alta to a valid Access email that is not registered, without data", async () => {
    const res = await handler(post("nobody@x.co"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "PENDING_REGISTRATION", message: "Pendiente de alta" });
  });
});
