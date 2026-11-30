import { describe, expect, it } from "vitest";
import * as catalog from "../catalog/endpoints";
import type { AppUser } from "../context";
import { parseEnv } from "../env";
import { defineEndpoint, type EndpointDeps } from "../http/define-endpoint";
import { saveSettingEndpoint, settingsEndpoint } from "./endpoints";

const ORIGIN = "https://swc.example.co";
const users: Record<string, AppUser> = {
  "admin@x.co": { email: "admin@x.co", role: "ADMIN", active: true, loadsDailyPrice: false },
  "user@x.co": { email: "user@x.co", role: "USER", active: true, loadsDailyPrice: true },
};
const deps: EndpointDeps = {
  env: parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN }),
  findUserByEmail: async (email) => users[email] ?? null,
};
const request = (email: string, body?: unknown) =>
  new Request(`${ORIGIN}/api/x`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": email },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("catalog and settings endpoint guards", () => {
  const writes = [saveSettingEndpoint, ...Object.values(catalog).filter((e) => e !== catalog.catalogEndpoint)];

  it("answers 403 to a USER on every write and on reading the settings", async () => {
    expect(writes).toHaveLength(8);
    for (const spec of writes) {
      // Each spec has its own input type; the guard runs before it matters.
      const handler = defineEndpoint(spec as typeof saveSettingEndpoint, deps);
      expect((await handler(request("user@x.co", {}))).status, spec.name).toBe(403);
    }
    expect((await defineEndpoint(settingsEndpoint, deps)(request("user@x.co"))).status).toBe(403);
  });

  it("refuses pdf_auto without the written authorization with the refine message", async () => {
    const body = { key: "market.sources", value: { mode: "pdf_auto", writtenAuthorization: null, variationWarningPct: 5 } };
    const res = await defineEndpoint(saveSettingEndpoint, deps)(request("admin@x.co", body));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ fields: { value: ["La captura automática exige la autorización escrita de la FNC"] } });
  });
});
