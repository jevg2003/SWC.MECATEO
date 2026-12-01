import { defineEndpoint } from "@/server/http/define-endpoint";
import { operationEndpoints } from "@/server/operations/endpoints";

const operations = operationEndpoints();

export const POST = defineEndpoint(operations.confirm);
