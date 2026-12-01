import { bandInput, bandOptionsInput, bandOptionsOutput, bandUserOutput } from "@/contracts/pricing";
import {
  adminEmptyInput,
  contractsOutput,
  previewContractInput,
  previewContractOutput,
  pricingDetailOutput,
  saveContractInput,
  saveContractOutput,
  saveCostsInput,
  saveCostsOutput,
} from "@/contracts/pricing-admin";
import type { EndpointSpec } from "../http/define-endpoint";
import { listContracts, previewContract, pricingDetail, saveContract, saveCosts } from "./admin";
import { bandOptions, readUserBand } from "./user-band";

const db = async () => (await import("../db/client")).getDb();
const transaction = async () => {
  const { getPool, inTransaction } = await import("../db/client");
  return <T>(fn: Parameters<typeof inTransaction<T>>[1]) => inTransaction(getPool(), fn);
};

export const bandEndpoint = {
  name: "pricing.band",
  roles: ["ADMIN", "USER"],
  input: bandInput,
  // Same whitelist for both roles: the Administrator reads figures through pricing.detail.
  output: { ADMIN: bandUserOutput, USER: bandUserOutput },
  async handler({ input, actor }) {
    return readUserBand(await db(), actor.companyId, input, new Date());
  },
} satisfies EndpointSpec<typeof bandInput, { ADMIN: typeof bandUserOutput; USER: typeof bandUserOutput }>;

export const bandOptionsEndpoint = {
  name: "pricing.options",
  roles: ["ADMIN", "USER"],
  input: bandOptionsInput,
  output: { ADMIN: bandOptionsOutput, USER: bandOptionsOutput },
  async handler({ actor }) {
    return bandOptions(await db(), actor.companyId);
  },
} satisfies EndpointSpec<typeof bandOptionsInput, { ADMIN: typeof bandOptionsOutput; USER: typeof bandOptionsOutput }>;

export const pricingDetailEndpoint = {
  name: "pricing.detail",
  roles: ["ADMIN"],
  input: adminEmptyInput,
  output: { ADMIN: pricingDetailOutput },
  async handler({ actor }) {
    return pricingDetail(await db(), actor.companyId);
  },
} satisfies EndpointSpec<typeof adminEmptyInput, { ADMIN: typeof pricingDetailOutput }>;

export const contractsEndpoint = {
  name: "pricing.contracts",
  roles: ["ADMIN"],
  input: adminEmptyInput,
  output: { ADMIN: contractsOutput },
  async handler({ actor }) {
    return listContracts(await db(), actor.companyId);
  },
} satisfies EndpointSpec<typeof adminEmptyInput, { ADMIN: typeof contractsOutput }>;

export const saveContractEndpoint = {
  name: "pricing.saveContract",
  roles: ["ADMIN"],
  input: saveContractInput,
  output: { ADMIN: saveContractOutput },
  async handler({ input, actor }) {
    const run = await transaction();
    return run((tx) => saveContract(tx.db, actor.companyId, input, actor.email, new Date()));
  },
} satisfies EndpointSpec<typeof saveContractInput, { ADMIN: typeof saveContractOutput }>;

export const previewContractEndpoint = {
  name: "pricing.preview",
  roles: ["ADMIN"],
  input: previewContractInput,
  output: { ADMIN: previewContractOutput },
  async handler({ input, actor }) {
    return previewContract(await db(), actor.companyId, input.contract, new Date());
  },
} satisfies EndpointSpec<typeof previewContractInput, { ADMIN: typeof previewContractOutput }>;

export const saveCostsEndpoint = {
  name: "pricing.saveCosts",
  roles: ["ADMIN"],
  input: saveCostsInput,
  output: { ADMIN: saveCostsOutput },
  async handler({ input, actor }) {
    const run = await transaction();
    return run((tx) => saveCosts(tx.db, actor.companyId, input.costs, actor.email, new Date()));
  },
} satisfies EndpointSpec<typeof saveCostsInput, { ADMIN: typeof saveCostsOutput }>;
