import { z } from "zod";
import { operationInputSchema } from "@/contracts/operations";
import { addPriceInput } from "@/contracts/competition";
import { saveContractInput, saveCostsInput } from "@/contracts/pricing-admin";

export const PROPOSAL_KINDS = ["operation", "competitor_price", "contract", "costs"] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];
/** Contract and cost structure are Administrator data, like their forms. */
export const ADMIN_KINDS: readonly ProposalKind[] = ["contract", "costs"];
export const MAX_PENDING_PER_HOUR = 10;

/** What backs a proposal: a quote of what the person wrote, or the attachment name and the span of its text. */
export const evidenceSchema = z
  .strictObject({
    source: z.enum(["message", "attachment"]),
    name: z.string().trim().max(120).optional(),
    quote: z.string().trim().min(3, { error: "Cite lo que dijo la persona" }).max(500),
  })
  .refine((e) => e.source === "message" || Boolean(e.name), { path: ["name"], error: "Indique el nombre del archivo" });
export type Evidence = z.infer<typeof evidenceSchema>;

/** The SAME schemas as the manual forms: a proposal is never looser than a person typing. */
export const PAYLOAD_SCHEMAS = {
  operation: operationInputSchema,
  competitor_price: addPriceInput,
  contract: saveContractInput,
  costs: saveCostsInput,
} as const satisfies Record<ProposalKind, z.ZodType>;

export const proposalView = z.strictObject({
  id: z.uuid(),
  kind: z.enum(PROPOSAL_KINDS),
  /** Field and value, already worded for the person. */
  rows: z.array(z.strictObject({ label: z.string(), value: z.string() })),
  evidence: evidenceSchema,
  createdAt: z.iso.datetime(),
});
export type ProposalView = z.infer<typeof proposalView>;

export const listProposalsInput = z.strictObject({});
export const listProposalsOutput = z.strictObject({ items: z.array(proposalView) });
export const decideProposalInput = z.strictObject({ id: z.uuid() });
export const decideProposalOutput = z.strictObject({ id: z.uuid(), status: z.enum(["applied", "rejected"]) });
