import { inviteMemberInput, listMembersInput, listMembersOutput, memberOutput, setMemberActiveInput } from "@/contracts/members";
import type { EndpointSpec } from "../http/define-endpoint";
import type { Db } from "../db/client";
import { changeMemberActive, inviteMember, listMembers } from "./members";

const transaction = async <T>(work: (db: Db) => Promise<T>): Promise<T> => {
  const { getPool, inTransaction } = await import("../db/client");
  return inTransaction(getPool(), ({ db }) => work(db));
};

export const listMembersEndpoint = {
  name: "members.list",
  roles: ["ADMIN"],
  input: listMembersInput,
  output: { ADMIN: listMembersOutput },
  async handler({ actor }) {
    const { getDb } = await import("../db/client");
    return { members: await listMembers(getDb(), actor.companyId) };
  },
} satisfies EndpointSpec<typeof listMembersInput, { ADMIN: typeof listMembersOutput }>;

export const inviteMemberEndpoint = {
  name: "members.invite",
  roles: ["ADMIN"],
  input: inviteMemberInput,
  output: { ADMIN: memberOutput },
  handler: ({ input, actor }) => transaction((db) => inviteMember(db, input, actor)),
} satisfies EndpointSpec<typeof inviteMemberInput, { ADMIN: typeof memberOutput }>;

export const setMemberActiveEndpoint = {
  name: "members.setActive",
  roles: ["ADMIN"],
  input: setMemberActiveInput,
  output: { ADMIN: memberOutput },
  handler: ({ input, actor }) => transaction((db) => changeMemberActive(db, input, actor)),
} satisfies EndpointSpec<typeof setMemberActiveInput, { ADMIN: typeof memberOutput }>;
