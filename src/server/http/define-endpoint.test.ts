import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AppError } from "@/contracts/shared/errors";
import { probeSpec } from "@/app/api/_probe/route";
import { parseEnv } from "../env";
import type { AppUser } from "../context";
import { defineEndpoint, type EndpointDeps } from "./define-endpoint";

const ORIGIN = "https://swc.example.co";
const users: Record<string, AppUser> = {
  "admin@x.co": { email: "admin@x.co", role: "ADMIN", active: true, loadsDailyPrice: false },
  "user@x.co": { email: "user@x.co", role: "USER", active: true, loadsDailyPrice: false },
  "off@x.co": { email: "off@x.co", role: "USER", active: false, loadsDailyPrice: false },
};

function deps(env: Record<string, string> = {}): EndpointDeps {
  return {
    env: parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN, ...env }),
    findUserByEmail: async (email) => users[email.toLowerCase()] ?? null,
  };
}

function post(body: BodyInit, headers: Record<string, string>) {
  return new Request(`${ORIGIN}/api/_probe`, { method: "POST", body, headers });
}
const json = (value: unknown) => JSON.stringify(value);

describe("defineEndpoint (probe route)", () => {
  const handler = defineEndpoint(probeSpec, deps());

  it("returns the output declared for the actor's role and strips nothing silently", async () => {
    const asAdmin = await handler(post(json({ note: "hola" }), { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "admin@x.co" }));
    expect(asAdmin.status).toBe(200);
    expect(await asAdmin.json()).toEqual({ echo: "hola", role: "ADMIN", secret: "solo-admin" });

    const asUser = await handler(post(json({ note: "hola" }), { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "user@x.co" }));
    expect(asUser.status).toBe(200);
    expect(await asUser.json()).toEqual({ echo: "hola", role: "USER" });
  });

  it("rejects a POST without Sec-Fetch-Site and without a valid Origin with 403", async () => {
    const noHeaders = await handler(post(json({ note: "x" }), { "content-type": "application/json", "x-access-email": "admin@x.co" }));
    expect(noHeaders.status).toBe(403);
    const badOrigin = await handler(post(json({ note: "x" }), { origin: "https://evil.co", "content-type": "application/json", "x-access-email": "admin@x.co" }));
    expect(badOrigin.status).toBe(403);
    const crossSite = await handler(post(json({ note: "x" }), { "sec-fetch-site": "cross-site", origin: ORIGIN, "content-type": "application/json", "x-access-email": "admin@x.co" }));
    expect(crossSite.status).toBe(403);
  });

  it("accepts a POST with a matching Origin when Sec-Fetch-Site is absent", async () => {
    const res = await handler(post(json({ note: "x" }), { origin: ORIGIN, "content-type": "application/json", "x-access-email": "user@x.co" }));
    expect(res.status).toBe(200);
  });

  it("rejects multipart from another origin with 403 and accepts it same-origin", async () => {
    const form = () => { const f = new FormData(); f.set("note", "archivo"); return f; };
    const cross = await handler(post(form(), { "sec-fetch-site": "cross-site", "x-access-email": "admin@x.co" }));
    expect(cross.status).toBe(403);
    const same = await handler(post(form(), { "sec-fetch-site": "same-origin", "x-access-email": "user@x.co" }));
    expect(same.status).toBe(200);
    expect(await same.json()).toEqual({ echo: "archivo", role: "USER" });
  });

  it("answers 400 with field names on invalid input", async () => {
    const res = await handler(post(json({ note: "x", extra: 1 }), { "sec-fetch-site": "same-origin", "content-type": "application/json", "x-access-email": "user@x.co" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "INVALID_INPUT" });
  });

  it("answers 401 without identity and 403 for unregistered or inactive users", async () => {
    const h = { "sec-fetch-site": "same-origin", "content-type": "application/json" };
    expect((await handler(post(json({ note: "x" }), h))).status).toBe(401);
    const unknown = await handler(post(json({ note: "x" }), { ...h, "x-access-email": "nobody@x.co" }));
    expect(unknown.status).toBe(403);
    expect(await unknown.json()).toEqual({ code: "PENDING_REGISTRATION", message: "Pendiente de alta" });
    expect((await handler(post(json({ note: "x" }), { ...h, "x-access-email": "off@x.co" }))).status).toBe(403);
  });

  it("ignores DEV_ACCESS_EMAIL with NODE_ENV=production and uses it only in development", async () => {
    const h = { "sec-fetch-site": "same-origin", "content-type": "application/json" };
    const prod = defineEndpoint(probeSpec, deps({ NODE_ENV: "production", DEV_ACCESS_EMAIL: "admin@x.co" }));
    expect((await prod(post(json({ note: "x" }), h))).status).toBe(401);
    const dev = defineEndpoint(probeSpec, deps({ NODE_ENV: "development", DEV_ACCESS_EMAIL: "admin@x.co" }));
    expect((await dev(post(json({ note: "x" }), h))).status).toBe(200);
  });
});

describe("defineEndpoint (role and output guards)", () => {
  const get = (email: string) => new Request(`${ORIGIN}/api/x?n=1`, { headers: { "x-access-email": email } });

  it("rejects a USER on an ADMIN-only endpoint with 403", async () => {
    const handler = defineEndpoint(
      { name: "test.adminOnly", roles: ["ADMIN"], input: z.strictObject({ n: z.coerce.number() }), output: { ADMIN: z.strictObject({ n: z.number() }) }, handler: ({ input }) => input },
      deps(),
    );
    expect((await handler(get("user@x.co"))).status).toBe(403);
    expect(await (await handler(get("admin@x.co"))).json()).toEqual({ n: 1 });
  });

  it("answers an opaque 500 when the handler returns an undeclared key", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = defineEndpoint(
      { name: "test.leak", roles: ["USER"], input: z.strictObject({ n: z.coerce.number() }), output: { USER: z.strictObject({ n: z.number() }) }, handler: ({ input }) => ({ ...input, costCop: "999" }) },
      deps(),
    );
    const res = await handler(get("user@x.co"));
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({ code: "INTERNAL", message: "Error interno" });
    expect(body).not.toContain("costCop");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("maps an AppError to its status and code, with detail only for an ADMIN", async () => {
    const handler = defineEndpoint(
      {
        name: "test.appError",
        roles: ["ADMIN", "USER"],
        input: z.strictObject({ n: z.coerce.number() }),
        output: { ADMIN: z.strictObject({}), USER: z.strictObject({}) },
        handler: () => {
          throw new AppError("LAST_ADMIN", "Debe quedar al menos un Administrador activo", { admins: 1 });
        },
      },
      deps(),
    );
    const asUser = await handler(get("user@x.co"));
    expect(asUser.status).toBe(409);
    expect(await asUser.json()).toEqual({ code: "LAST_ADMIN", message: "Debe quedar al menos un Administrador activo" });
    const asAdmin = await handler(get("admin@x.co"));
    expect(await asAdmin.json()).toEqual({ code: "LAST_ADMIN", message: "Debe quedar al menos un Administrador activo", detail: { admins: 1 } });
  });

  it("passes loadsDailyPrice to the handler", async () => {
    const handler = defineEndpoint(
      { name: "test.actor", roles: ["USER"], input: z.strictObject({ n: z.coerce.number() }), output: { USER: z.strictObject({ loads: z.boolean() }) }, handler: ({ actor }) => ({ loads: actor.loadsDailyPrice }) },
      deps(),
    );
    expect(await (await handler(get("user@x.co"))).json()).toEqual({ loads: false });
  });
});
