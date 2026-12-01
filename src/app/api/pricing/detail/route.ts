import { defineEndpoint } from "@/server/http/define-endpoint";
import { pricingDetailEndpoint } from "@/server/pricing/endpoints";

export const GET = defineEndpoint(pricingDetailEndpoint);
