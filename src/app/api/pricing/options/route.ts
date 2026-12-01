import { defineEndpoint } from "@/server/http/define-endpoint";
import { bandOptionsEndpoint } from "@/server/pricing/endpoints";

export const GET = defineEndpoint(bandOptionsEndpoint);
