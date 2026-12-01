import { defineEndpoint } from "@/server/http/define-endpoint";
import { bandEndpoint } from "@/server/pricing/endpoints";

export const GET = defineEndpoint(bandEndpoint);
