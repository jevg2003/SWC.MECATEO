import { defineEndpoint } from "@/server/http/define-endpoint";
import { saveCostsEndpoint } from "@/server/pricing/endpoints";

export const POST = defineEndpoint(saveCostsEndpoint);
