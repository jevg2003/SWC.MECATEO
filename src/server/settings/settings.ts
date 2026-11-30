import { SETTING_SCHEMAS, settingKeySchema, type SaveSettingInput, type SettingKey, type SettingsSnapshot, type SettingValue } from "@/contracts/settings";
import type { Db } from "../db/client";
import { auditLog } from "../db/schema";
import { insertSetting, latestSetting, settingHistory } from "../db/settings-repository";

const HISTORY_LIMIT = 20;

/** The current value of a key, validated on read; the schema defaults while nothing is stored. */
export async function readSetting<K extends SettingKey>(db: Db, key: K): Promise<SettingValue<K>> {
  const row = await latestSetting(db, key);
  // An invalid stored value throws: silently using the default would hide a broken configuration.
  return SETTING_SCHEMAS[key].parse(row?.value ?? {}) as SettingValue<K>;
}

/** Must run inside a transaction: the new row and its audit entry go together. */
export async function saveSetting(db: Db, input: SaveSettingInput, actor: string): Promise<{ key: SettingKey }> {
  const before = await latestSetting(db, input.key);
  await insertSetting(db, input.key, input.value, actor);
  await db.insert(auditLog).values({ actor, action: "setting.save", entity: `setting:${input.key}`, before: before?.value ?? null, after: input.value });
  return { key: input.key };
}

export async function getSettingsSnapshot(db: Db): Promise<SettingsSnapshot> {
  const entries = [];
  for (const key of settingKeySchema.options) entries.push([key, await readSetting(db, key)] as const);
  const history = await settingHistory(db, HISTORY_LIMIT);
  return {
    values: Object.fromEntries(entries) as SettingsSnapshot["values"],
    history: history.map((h) => ({ key: h.key, value: h.value, editedBy: h.editedBy, validFrom: h.validFrom.toISOString() })),
  };
}
