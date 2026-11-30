import { alertsOutput, markSeenOutput, type Alerts } from "@/contracts/alerts";
import { fetchJson } from "@/features/mercado/api";

export const fetchAlerts = (): Promise<Alerts> => fetchJson("/api/alerts", alertsOutput);

export const postAlertSeen = (alertId: string) => fetchJson("/api/alerts/seen", markSeenOutput, { method: "POST", body: JSON.stringify({ alertId }) });
