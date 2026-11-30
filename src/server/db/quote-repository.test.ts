import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { quote } from "./schema";
import { insertQuote, saveQuoteVersion } from "./quote-repository";
import { hasTestDb, useTestDb } from "./test-db";

describe.skipIf(!hasTestDb)("quote repository (Postgres)", () => {
  const { rollback } = useTestDb();
  const base = { indicator: "FNC_FR94", valueDate: "2000-01-03", unit: "COP/carga", source: "manual" } as const;
  const rows = (db: Parameters<typeof saveQuoteVersion>[0]) =>
    db.select({ version: quote.version, value: quote.value }).from(quote)
      .where(and(eq(quote.indicator, base.indicator), eq(quote.valueDate, base.valueDate))).orderBy(quote.version);

  it("round-trips a numeric value as the exact decimal string", () =>
    rollback(async ({ db }) => {
      const saved = await insertQuote(db, { ...base, indicator: "KC_CLOSE", value: "268.20", unit: "USc/lb" });
      expect(saved.value).toBe("268.20");
      const [read] = await db.select({ value: quote.value }).from(quote).where(eq(quote.id, saved.id));
      expect(read?.value).toBe("268.20");
    }));

  it("keeps one row when the same quote is saved twice", () =>
    rollback(async ({ db }) => {
      const first = await saveQuoteVersion(db, { ...base, value: "2000000" });
      const second = await saveQuoteVersion(db, { ...base, value: "2000000.00" });
      expect(first.created).toBe(true);
      expect(second.created).toBe(false);
      expect(await rows(db)).toEqual([{ version: 1, value: "2000000" }]);
    }));

  it("creates version 2 when the value for the same date changes", () =>
    rollback(async ({ db }) => {
      await saveQuoteVersion(db, { ...base, value: "2000000" });
      const corrected = await saveQuoteVersion(db, { ...base, value: "2130000" });
      expect(corrected).toMatchObject({ created: true, quote: { version: 2, value: "2130000" } });
      expect(await rows(db)).toEqual([{ version: 1, value: "2000000" }, { version: 2, value: "2130000" }]);
    }));
});
