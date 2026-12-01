import { defineEndpoint } from "@/server/http/define-endpoint";
import { contractsEndpoint, saveContractEndpoint } from "@/server/pricing/endpoints";

export const GET = defineEndpoint(contractsEndpoint);
export const POST = defineEndpoint(saveContractEndpoint);
