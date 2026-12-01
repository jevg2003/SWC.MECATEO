import { addCompetitorEndpoint, setCompetitorActiveEndpoint } from "@/server/competition/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const POST = defineEndpoint(addCompetitorEndpoint);
export const PATCH = defineEndpoint(setCompetitorActiveEndpoint);
