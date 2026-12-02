import { briefingInput, briefingOutput } from "@/contracts/briefing";
import type { EndpointSpec } from "../http/define-endpoint";
import { readBriefing } from "./briefing";

export const briefingEndpoint = {
  name: "briefing.read",
  roles: ["ADMIN", "USER"],
  input: briefingInput,
  output: { ADMIN: briefingOutput, USER: briefingOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return readBriefing(getDb(), actor.companyId, new Date());
  },
} satisfies EndpointSpec<typeof briefingInput, { ADMIN: typeof briefingOutput; USER: typeof briefingOutput }>;
