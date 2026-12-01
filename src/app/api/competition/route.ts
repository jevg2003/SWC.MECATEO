import { addPriceEndpoint, competitionEndpoint } from "@/server/competition/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const GET = defineEndpoint(competitionEndpoint);
export const POST = defineEndpoint(addPriceEndpoint);
