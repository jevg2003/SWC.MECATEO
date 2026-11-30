import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { saveSettingInput } from "@/contracts/settings";
import { getSettingsSnapshot, readSetting, saveSetting } from "../settings/settings";
import { auditLog, setting } from "./schema";
import { hasTestDb, useTestDb } from "./test-db";

const sources = (variationWarningPct: number) =>
  saveSettingInput.parse({ key: "market.sources", value: { mode: "manual", writtenAuthorization: null, variationWarningPct } });

describe.skipIf(!hasTestDb)("settings (Postgres)", () => {
  const { rollback } = useTestDb();

  it("answers the defaults while nothing is stored", () =>
    rollback(async (tx) => {
      await tx.db.delete(setting);
      const { values, history } = await getSettingsSnapshot(tx.db);
      expect(values["market.sources"]).toEqual({ mode: "manual", writtenAuthorization: null, variationWarningPct: 5 });
      expect(values["pricing.band"]).toEqual({ stepCopCarga: 50_000, publishedFr: [94], snapshotTime: "17:00" });
      expect(values["yield.base"]).toEqual({ baseFr: "94" });
      expect(history).toEqual([]);
    }));

  it("keeps history with edited_by and audits each change", () =>
    rollback(async (tx) => {
      await tx.db.delete(setting);
      await saveSetting(tx.db, sources(7), "a@x.co");
      await saveSetting(tx.db, sources(9), "b@x.co");
      expect((await readSetting(tx.db, "market.sources")).variationWarningPct).toBe(9);
      const rows = await tx.db.select().from(setting).where(eq(setting.key, "market.sources"));
      expect(rows.map((r) => r.editedBy).sort()).toEqual(["a@x.co", "b@x.co"]);
      const { history } = await getSettingsSnapshot(tx.db);
      expect(history.map((h) => h.editedBy)).toEqual(["b@x.co", "a@x.co"]);
      expect(await tx.db.select().from(auditLog).where(eq(auditLog.entity, "setting:market.sources"))).toEqual(
        expect.arrayContaining([expect.objectContaining({ actor: "b@x.co", action: "setting.save" })]),
      );
    }));
});
