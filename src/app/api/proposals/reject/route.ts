import { defineEndpoint } from "@/server/http/define-endpoint";
import { rejectProposalEndpoint } from "@/server/proposals/endpoints";

export const POST = defineEndpoint(rejectProposalEndpoint);
