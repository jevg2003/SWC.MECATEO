import { contractsOutput, previewContractOutput, pricingDetailOutput, saveContractOutput, saveCostsOutput } from "@/contracts/pricing-admin";
import type { CostStructure } from "@/core/pricing/cost-structure";
import type { SaleContract } from "@/core/pricing/sale-contract";
import { fetchJson } from "@/features/mercado/api";

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const fetchDetail = () => fetchJson("/api/pricing/detail", pricingDetailOutput);
export const fetchContracts = () => fetchJson("/api/pricing/contracts", contractsOutput);
export const postContract = (contract: SaleContract, contractId?: string) => fetchJson("/api/pricing/contracts", saveContractOutput, post({ contractId, contract }));
export const postPreview = (contract: SaleContract) => fetchJson("/api/pricing/preview", previewContractOutput, post({ contract }));
export const postCosts = (costs: CostStructure) => fetchJson("/api/pricing/costs", saveCostsOutput, post({ costs }));
