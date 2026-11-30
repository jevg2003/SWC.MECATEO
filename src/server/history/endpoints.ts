import { historyInput, historyOutput } from "@/contracts/history";
import type { EndpointSpec } from "../http/define-endpoint";
import { getHistory } from "./history";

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
