import { setCompanyTypesEndpoint } from "@/server/catalog/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const POST = defineEndpoint(setCompanyTypesEndpoint);
