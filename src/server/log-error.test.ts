import { describe, expect, it } from "vitest";
import { loggable } from "./log-error";

describe("loggable", () => {
  it("drops the values of a database error and leaves other errors alone", () => {
    const cause = Object.assign(new Error("duplicate key"), { severity: "ERROR", code: "23505", constraint: "quote_key", detail: "Key (value)=(2130000)" });
    const drizzle = Object.assign(new Error("Failed query: insert ... params: 2130000", { cause }), { query: "insert into quote values ($1)", params: ["2130000"] });
    for (const error of [drizzle, cause]) expect(JSON.stringify(loggable(error))).not.toContain("2130000");
    expect(loggable(drizzle)).toMatchObject({ code: "23505", constraint: "quote_key" });
    const plain = new Error("boom");
    expect(loggable(plain)).toBe(plain);
  });
});
