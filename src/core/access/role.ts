import { z } from "zod";

/** The two roles of the app (plan §11): the Administrator and the User. */
export const roleSchema = z.enum(["ADMIN", "USER"]);
export type Role = z.infer<typeof roleSchema>;
