import { addCompetitorInput, addPriceInput, competitionInput, competitionOutput, competitorIdOutput, setCompetitorActiveInput } from "@/contracts/competition";
import type { Db } from "../db/client";
import type { EndpointSpec } from "../http/define-endpoint";
import { addCompetitor, addPrice, getCompetition, setCompetitorActive } from "./competition";

const transaction = async <T>(work: (db: Db) => Promise<T>): Promise<T> => {
  const { getPool, inTransaction } = await import("../db/client");
  return inTransaction(getPool(), ({ db }) => work(db));
};

export const competitionEndpoint = {
  name: "competition.list",
  roles: ["ADMIN", "USER"],
  input: competitionInput,
  output: { ADMIN: competitionOutput, USER: competitionOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return getCompetition(getDb(), actor);
  },
} satisfies EndpointSpec<typeof competitionInput, { ADMIN: typeof competitionOutput; USER: typeof competitionOutput }>;

export const addPriceEndpoint = {
  name: "competition.addPrice",
  roles: ["ADMIN", "USER"],
  input: addPriceInput,
  output: { ADMIN: competitorIdOutput, USER: competitorIdOutput },
  handler: ({ input, actor }) => transaction((db) => addPrice(db, input, actor)),
} satisfies EndpointSpec<typeof addPriceInput, { ADMIN: typeof competitorIdOutput; USER: typeof competitorIdOutput }>;

export const addCompetitorEndpoint = {
  name: "competition.addCompetitor",
  roles: ["ADMIN"],
  input: addCompetitorInput,
  output: { ADMIN: competitorIdOutput },
  handler: ({ input, actor }) => transaction((db) => addCompetitor(db, input, actor)),
} satisfies EndpointSpec<typeof addCompetitorInput, { ADMIN: typeof competitorIdOutput }>;

export const setCompetitorActiveEndpoint = {
  name: "competition.setActive",
  roles: ["ADMIN"],
  input: setCompetitorActiveInput,
  output: { ADMIN: competitorIdOutput },
  handler: ({ input, actor }) => transaction((db) => setCompetitorActive(db, input, actor)),
} satisfies EndpointSpec<typeof setCompetitorActiveInput, { ADMIN: typeof competitorIdOutput }>;
