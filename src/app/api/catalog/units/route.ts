import { createUnitEndpoint, deleteUnitEndpoint, updateUnitEndpoint } from "@/server/catalog/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const POST = defineEndpoint(createUnitEndpoint);
export const PATCH = defineEndpoint(updateUnitEndpoint);
export const DELETE = defineEndpoint(deleteUnitEndpoint);
