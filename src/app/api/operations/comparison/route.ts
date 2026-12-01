import { defineEndpoint } from "@/server/http/define-endpoint";
import { operationEndpoints } from "@/server/operations/endpoints";

export const GET = defineEndpoint(operationEndpoints().comparison);
