import { decideProposalInput, decideProposalOutput, listProposalsInput, listProposalsOutput } from "@/contracts/proposals";
import type { Actor } from "../context";
import type { Db } from "../db/client";
import type { EndpointSpec } from "../http/define-endpoint";
import { applyProposal, listPending, rejectProposal } from "./proposals";

const transaction = async <T>(work: (db: Db) => Promise<T>): Promise<T> => {
  const { getPool, inTransaction } = await import("../db/client");
  return inTransaction(getPool(), ({ db }) => work(db));
};

export const listProposalsEndpoint = {
  name: "proposals.list",
  roles: ["ADMIN", "USER"],
  input: listProposalsInput,
  output: { ADMIN: listProposalsOutput, USER: listProposalsOutput },
  async handler({ actor }: { actor: Actor }) {
    const { getDb } = await import("../db/client");
    return { items: await listPending(getDb(), actor) };
  },
} satisfies EndpointSpec<typeof listProposalsInput, { ADMIN: typeof listProposalsOutput; USER: typeof listProposalsOutput }>;

/** Both roles may call it; the kind decides inside (contract and costs are for the Administrator). */
export const applyProposalEndpoint = {
  name: "proposals.apply",
  roles: ["ADMIN", "USER"],
  input: decideProposalInput,
  output: { ADMIN: decideProposalOutput, USER: decideProposalOutput },
  handler: ({ input, actor }) => transaction((db) => applyProposal(db, actor, input.id, new Date())),
} satisfies EndpointSpec<typeof decideProposalInput, { ADMIN: typeof decideProposalOutput; USER: typeof decideProposalOutput }>;

export const rejectProposalEndpoint = {
  name: "proposals.reject",
  roles: ["ADMIN", "USER"],
  input: decideProposalInput,
  output: { ADMIN: decideProposalOutput, USER: decideProposalOutput },
  handler: ({ input, actor }) => transaction((db) => rejectProposal(db, actor, input.id, new Date())),
} satisfies EndpointSpec<typeof decideProposalInput, { ADMIN: typeof decideProposalOutput; USER: typeof decideProposalOutput }>;
