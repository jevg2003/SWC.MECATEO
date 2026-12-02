import { defineEndpoint } from "@/server/http/define-endpoint";
import { markAlertSeenEndpoint } from "@/server/signals/endpoints";

export const POST = defineEndpoint(markAlertSeenEndpoint);
