import { dailyQuotesInput, dailyQuotesOutput, marketSnapshotInput, marketSnapshotOutput } from "@/contracts/shared/market";
import type { EndpointSpec } from "../http/define-endpoint";
import { assertCanLoadDailyPrice, saveDailyQuotes } from "./daily-quotes";
import { getMarketSnapshot } from "./snapshot";

export const marketSnapshotEndpoint = {
  name: "market.snapshot",
  roles: ["ADMIN", "USER"],
  input: marketSnapshotInput,
  output: { ADMIN: marketSnapshotOutput, USER: marketSnapshotOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return getMarketSnapshot(getDb(), new Date(), actor);
  },
} satisfies EndpointSpec<typeof marketSnapshotInput, { ADMIN: typeof marketSnapshotOutput; USER: typeof marketSnapshotOutput }>;

export const saveDailyQuotesEndpoint = {
  name: "quotes.saveDaily",
  roles: ["ADMIN", "USER"],
  input: dailyQuotesInput,
  output: { ADMIN: dailyQuotesOutput, USER: dailyQuotesOutput },
  async handler({ input, actor }) {
    // Checked before touching the database, so a USER without the flag gets 403 and nothing else.
    assertCanLoadDailyPrice(actor);
    const [{ getPool, inTransaction }, { getBoss }] = await Promise.all([import("../db/client"), import("../jobs/boss")]);
    const boss = await getBoss();
    return inTransaction(getPool(), (tx) => saveDailyQuotes(tx, boss, input, actor));
  },
} satisfies EndpointSpec<typeof dailyQuotesInput, { ADMIN: typeof dailyQuotesOutput; USER: typeof dailyQuotesOutput }>;
