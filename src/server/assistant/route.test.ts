import { describe, expect, it, vi } from "vitest";
import { parseEnv } from "../env";
import { testUser } from "../test-users";
import type { Db } from "../db/client";
import { chatRoute } from "./route";

const ORIGIN = "https://swc.example.co";
const env = parseEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: ORIGIN });

const post = (headers: Record<string, string>) =>
  new Request(`${ORIGIN}/api/chat`, { method: "POST", headers, body: JSON.stringify({ messages: [{ id: "m", role: "user", parts: [{ type: "text", text: "hola" }] }], mode: "page" }) });

// No key: the answer is "not configured", so nothing past the identity checks touches the database.
const route = chatRoute({
  env,
  findUserByEmail: async (email) => (email === "u@x.co" ? testUser(email, "USER") : null),
  db: {} as Db,
  resolve: () => ({ ok: false, message: "El asistente no está configurado: falta la clave." }),
});
const session = { "sec-fetch-site": "same-origin", "x-access-email": "u@x.co" };

describe("POST /api/chat guards", () => {
  it.each([
    ["another origin", { "sec-fetch-site": "cross-site", "x-access-email": "u@x.co" }, 403],
    ["no session", { "sec-fetch-site": "same-origin" }, 401],
    ["an unregistered person", { "sec-fetch-site": "same-origin", "x-access-email": "n@x.co" }, 403],
    ["a screen showing another company", { ...session, "x-company-id": "otra" }, 409],
    ["a member without an AI key", session, 503],
  ] as const)("answers %s with %s", async (_name, headers, status) => {
    const response = await route(post(headers));
    expect(response.status).toBe(status);
  });
});

describe("POST /api/chat limits", () => {
  it("answers 429 after 20 questions in 5 minutes, per person, and recovers", async () => {
    vi.useFakeTimers();
    const limited = chatRoute({
      env,
      findUserByEmail: async (email) => testUser(email, "USER"),
      db: {} as Db,
      resolve: () => ({ ok: false, message: "sin clave" }),
    });
    const ask = async (email: string) => (await limited(post({ ...session, "x-access-email": email }))).status;
    for (let i = 0; i < 20; i++) expect(await ask("u@x.co")).toBe(503);
    expect(await ask("u@x.co")).toBe(429);
    expect(await ask("U@x.co")).toBe(429);
    expect(await ask("other@x.co")).toBe(503);
    vi.advanceTimersByTime(5 * 60_000 + 1);
    expect(await ask("u@x.co")).toBe(503);
    vi.useRealTimers();
  });
});
