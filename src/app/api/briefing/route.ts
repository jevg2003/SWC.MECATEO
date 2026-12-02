import { defineEndpoint } from "@/server/http/define-endpoint";
import { briefingEndpoint } from "@/server/briefing/endpoints";

export const GET = defineEndpoint(briefingEndpoint);
