import { defineEndpoint } from "@/server/http/define-endpoint";
import { inviteMemberEndpoint, listMembersEndpoint, setMemberActiveEndpoint } from "@/server/members/endpoints";

export const GET = defineEndpoint(listMembersEndpoint);
export const POST = defineEndpoint(inviteMemberEndpoint);
export const PATCH = defineEndpoint(setMemberActiveEndpoint);
