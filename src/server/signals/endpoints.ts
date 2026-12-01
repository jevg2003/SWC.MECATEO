import { alertsInput, alertsOutput, markSeenInput, markSeenOutput } from "@/contracts/alerts";
import type { EndpointSpec } from "../http/define-endpoint";
import { listAlerts, markSeen } from "./alerts";

export const listAlertsEndpoint = {
  name: "alerts.list",
  roles: ["ADMIN", "USER"],
  input: alertsInput,
  output: { ADMIN: alertsOutput, USER: alertsOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return listAlerts(getDb(), actor.companyId, actor.email, new Date());
  },
} satisfies EndpointSpec<typeof alertsInput, { ADMIN: typeof alertsOutput; USER: typeof alertsOutput }>;

export const markAlertSeenEndpoint = {
  name: "alerts.markSeen",
  roles: ["ADMIN", "USER"],
  input: markSeenInput,
  output: { ADMIN: markSeenOutput, USER: markSeenOutput },
  async handler({ input, actor }) {
    const { getDb } = await import("../db/client");
    // The email comes from the verified identity, never from the request body.
    return markSeen(getDb(), actor.companyId, actor.email, input.alertId);
  },
} satisfies EndpointSpec<typeof markSeenInput, { ADMIN: typeof markSeenOutput; USER: typeof markSeenOutput }>;
