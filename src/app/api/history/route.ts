import { defineEndpoint } from "@/server/http/define-endpoint";
import { historyEndpoint } from "@/server/history/endpoints";

export const GET = defineEndpoint(historyEndpoint);
