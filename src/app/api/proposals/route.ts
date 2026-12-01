import { defineEndpoint } from "@/server/http/define-endpoint";
import { listProposalsEndpoint } from "@/server/proposals/endpoints";

export const GET = defineEndpoint(listProposalsEndpoint);
