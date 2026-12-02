import { defineEndpoint } from "@/server/http/define-endpoint";
import { previewContractEndpoint } from "@/server/pricing/endpoints";

export const POST = defineEndpoint(previewContractEndpoint);
