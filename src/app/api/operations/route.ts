import { defineEndpoint } from "@/server/http/define-endpoint";
import { operationEndpoints } from "@/server/operations/endpoints";

const operations = operationEndpoints();

export const GET = defineEndpoint(operations.list);
export const POST = defineEndpoint(operations.create);
export const PATCH = defineEndpoint(operations.update);
