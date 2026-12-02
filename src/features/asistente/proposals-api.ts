import { decideProposalOutput } from "@/contracts/proposals";
import { fetchJson } from "@/features/mercado/api";

const decide = (action: "apply" | "reject", id: string) =>
  fetchJson(`/api/proposals/${action}`, decideProposalOutput, { method: "POST", body: JSON.stringify({ id }) });

export const applyProposal = (id: string) => decide("apply", id);
export const rejectProposal = (id: string) => decide("reject", id);
