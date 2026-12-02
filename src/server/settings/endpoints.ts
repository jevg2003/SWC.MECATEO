import { saveSettingInput, saveSettingOutput, settingsInput, settingsOutput } from "@/contracts/settings";
import { assertOperator } from "../context";
import { GLOBAL_KEYS } from "../db/settings-repository";
import type { EndpointSpec } from "../http/define-endpoint";
import { getSettingsSnapshot, saveSetting } from "./settings";

// Configuration is Administrator-only, reads included: the band step is not for the User (DEC-05).
export const settingsEndpoint = {
  name: "settings.get",
  roles: ["ADMIN"],
  input: settingsInput,
  output: { ADMIN: settingsOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return getSettingsSnapshot(getDb(), actor.companyId);
  },
} satisfies EndpointSpec<typeof settingsInput, { ADMIN: typeof settingsOutput }>;

export const saveSettingEndpoint = {
  name: "settings.save",
  roles: ["ADMIN"],
  input: saveSettingInput,
  output: { ADMIN: saveSettingOutput },
  async handler({ input, actor }) {
    if (GLOBAL_KEYS.includes(input.key)) assertOperator(actor);
    const { getPool, inTransaction } = await import("../db/client");
    return inTransaction(getPool(), (tx) => saveSetting(tx.db, actor.companyId, input, actor.email));
  },
} satisfies EndpointSpec<typeof saveSettingInput, { ADMIN: typeof saveSettingOutput }>;
