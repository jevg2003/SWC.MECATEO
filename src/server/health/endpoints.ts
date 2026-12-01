import { healthInput, healthOutput } from "@/contracts/health";
import type { EndpointSpec } from "../http/define-endpoint";
import { readHealth } from "./health";

export const healthEndpoint = {
  name: "health.read",
  roles: ["ADMIN", "USER"],
  input: healthInput,
  output: { ADMIN: healthOutput, USER: healthOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return readHealth(getDb(), actor.companyId, new Date());
  },
} satisfies EndpointSpec<typeof healthInput, { ADMIN: typeof healthOutput; USER: typeof healthOutput }>;
