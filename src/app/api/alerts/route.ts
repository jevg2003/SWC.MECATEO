import { defineEndpoint } from "@/server/http/define-endpoint";
import { listAlertsEndpoint } from "@/server/signals/endpoints";

export const GET = defineEndpoint(listAlertsEndpoint);
