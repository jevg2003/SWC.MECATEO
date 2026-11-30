import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { trmRate } from "./schema";
import { trmForDate } from "./trm-repository";
import { captureTrm } from "../sources/trm/capture-trm";
import { hasTestDb, useTestDb } from "./test-db";

const fixture = [{ valor: "3498.46", unidad: "COP", vigenciadesde: "2026-11-28T00:00:00.000", vigenciahasta: "2026-11-30T00:00:00.000" }];

describe.skipIf(!hasTestDb)("capture.trm (Postgres)", () => {
  const { rollback } = useTestDb();

  it("stores the validity range once and answers the Sunday inside it", () =>
    rollback(async ({ db }) => {
      await db.delete(trmRate).where(eq(trmRate.validFrom, "2026-11-28"));
      const fetchRows = async () => fixture;
      expect(await captureTrm(db, fetchRows)).toEqual({ received: 1, inserted: 1 });
      expect(await captureTrm(db, fetchRows)).toEqual({ received: 1, inserted: 0 });
      expect(await db.select().from(trmRate).where(eq(trmRate.validFrom, "2026-11-28"))).toHaveLength(1);
      expect(await trmForDate(db, "2026-11-29")).toMatchObject({ value: "3498.46", validFrom: "2026-11-28", validTo: "2026-11-30" });
    }));
});
