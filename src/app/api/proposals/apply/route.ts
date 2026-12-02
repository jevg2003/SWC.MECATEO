import { defineEndpoint } from "@/server/http/define-endpoint";
import { applyProposalEndpoint } from "@/server/proposals/endpoints";

export const POST = defineEndpoint(applyProposalEndpoint);
