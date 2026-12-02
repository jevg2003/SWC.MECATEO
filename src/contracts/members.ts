import { z } from "zod";

const email = z.string().trim().toLowerCase().min(1, { error: "Escriba un correo válido", abort: true }).pipe(z.email({ error: "Escriba un correo válido" }).max(200));
const role = z.enum(["ADMIN", "USER"], { error: "Elija un rol" });

export const memberSchema = z.strictObject({ email: z.string(), role, active: z.boolean() });
export type Member = z.infer<typeof memberSchema>;

export const listMembersInput = z.strictObject({});
export const listMembersOutput = z.strictObject({ members: z.array(memberSchema) });
export const inviteMemberInput = z.strictObject({ email, role });
export type InviteMemberInput = z.infer<typeof inviteMemberInput>;
export const setMemberActiveInput = z.strictObject({ email, active: z.boolean() });
export type SetMemberActiveInput = z.infer<typeof setMemberActiveInput>;
export const memberOutput = z.strictObject({ email: z.string() });
