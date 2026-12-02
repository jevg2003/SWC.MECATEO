import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("accepts a minimal production environment", () => {
    const env = parseEnv({ NODE_ENV: "production", DATABASE_URL: "postgres://u:p@db:5432/cafe", APP_ORIGIN: "https://swc.mecateo.co" });
    expect(env.DATABASE_URL).toBe("postgres://u:p@db:5432/cafe");
    expect(env.APP_ORIGIN).toBe("https://swc.mecateo.co");
  });

  it("drops DEV_ACCESS_EMAIL outside NODE_ENV=development", () => {
    const base = { DATABASE_URL: "postgres://localhost/cafe", APP_ORIGIN: "http://localhost:3000", DEV_ACCESS_EMAIL: "a@b.co" };
    expect(parseEnv({ ...base, NODE_ENV: "production" }).DEV_ACCESS_EMAIL).toBeUndefined();
    expect(parseEnv({ ...base, NODE_ENV: "test" }).DEV_ACCESS_EMAIL).toBeUndefined();
    expect(parseEnv({ ...base, NODE_ENV: "development" }).DEV_ACCESS_EMAIL).toBe("a@b.co");
  });

  it("rejects a missing DATABASE_URL with the variable name", () => {
    expect(() => parseEnv({ NODE_ENV: "production", APP_ORIGIN: "https://x.co" })).toThrow(/DATABASE_URL/);
  });
});

describe("BOOTSTRAP_ADMIN_EMAILS", () => {
  const base = { NODE_ENV: "test", DATABASE_URL: "postgres://localhost/x", APP_ORIGIN: "https://x.co" };
  it("splits and trims the list, empty by default", () => {
    expect(parseEnv(base).BOOTSTRAP_ADMIN_EMAILS).toEqual([]);
    expect(parseEnv({ ...base, BOOTSTRAP_ADMIN_EMAILS: " a@x.co, b@x.co ," }).BOOTSTRAP_ADMIN_EMAILS).toEqual(["a@x.co", "b@x.co"]);
  });
  it("rejects an invalid email", () => {
    expect(() => parseEnv({ ...base, BOOTSTRAP_ADMIN_EMAILS: "nope" })).toThrow(/BOOTSTRAP_ADMIN_EMAILS/);
  });
});
