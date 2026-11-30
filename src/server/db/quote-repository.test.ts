import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "./client";
import { quote } from "./schema";
import { insertQuote } from "./quote-repository";

// Runs against a real Postgres (docker compose locally, service container in CI) after `node scripts/migrate.mjs`.
// Never skipped in CI: a missing DATABASE_URL there must fail, not pass silently.
describe.skipIf(!process.env.DATABASE_URL && !process.env.CI)("quote repository (Postgres)", () => {
  const { db, pool } = createDb(process.env.DATABASE_URL ?? "");
  afterAll(() => pool.end());

  it("round-trips a numeric value as the exact decimal string", async () => {
    const valueDate = "2000-01-03";
    await db.delete(quote).where(eq(quote.valueDate, valueDate));

    const saved = await insertQuote(db, { indicator: "KC_CLOSE", valueDate, value: "268.20", unit: "USc/lb", source: "manual" });
    expect(saved.value).toBe("268.20");

    const [read] = await db.select({ value: quote.value }).from(quote).where(eq(quote.id, saved.id));
    expect(read?.value).toBe("268.20");
    await db.delete(quote).where(eq(quote.id, saved.id));
  });
});
