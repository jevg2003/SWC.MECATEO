import { defineEndpoint } from "@/server/http/define-endpoint";
import { healthEndpoint } from "@/server/health/endpoints";

export const GET = defineEndpoint(healthEndpoint);
