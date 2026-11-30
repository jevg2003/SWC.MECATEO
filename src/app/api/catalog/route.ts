import { catalogEndpoint } from "@/server/catalog/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const GET = defineEndpoint(catalogEndpoint);
