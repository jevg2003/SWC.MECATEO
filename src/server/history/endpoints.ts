import { seasonalityInput, seasonalityOutput } from "@/contracts/seasonality";
import { historyInput, historyOutput } from "@/contracts/history";
import type { EndpointSpec } from "../http/define-endpoint";
import { getHistory } from "./history";
import { getSeasonality } from "./seasonality";

export const historyEndpoint = {
  name: "history.series",
  roles: ["ADMIN", "USER"],
  input: historyInput,
  output: { ADMIN: historyOutput, USER: historyOutput },
  async handler({ input }) {
    const { getDb } = await import("../db/client");
    return getHistory(getDb(), input, new Date());
  },
} satisfies EndpointSpec<typeof historyInput, { ADMIN: typeof historyOutput; USER: typeof historyOutput }>;

export const seasonalityEndpoint = {
  name: "history.seasonality",
  roles: ["ADMIN", "USER"],
  input: seasonalityInput,
  output: { ADMIN: seasonalityOutput, USER: seasonalityOutput },
  async handler({ input }) {
    const { getDb } = await import("../db/client");
    return getSeasonality(getDb(), input.indicator, new Date());
  },
} satisfies EndpointSpec<typeof seasonalityInput, { ADMIN: typeof seasonalityOutput; USER: typeof seasonalityOutput }>;
