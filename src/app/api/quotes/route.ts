import { defineEndpoint } from "@/server/http/define-endpoint";
import { saveDailyQuotesEndpoint } from "@/server/market/endpoints";

export const POST = defineEndpoint(saveDailyQuotesEndpoint);
