import { defineEndpoint } from "@/server/http/define-endpoint";
import { seasonalityEndpoint } from "@/server/history/endpoints";

export const GET = defineEndpoint(seasonalityEndpoint);
