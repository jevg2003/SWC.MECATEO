import { describe, expect, it } from "vitest";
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
