import { z } from "zod";

/** Shape of `GET /api/fuentes`: booleans only. */
export const fuentesStatusSchema = z.object({
  flags: z.object({
    newsRss: z.boolean(),
    googleNews: z.boolean(),
    fncPdf: z.boolean(),
    nyCoffee: z.boolean(),
  }),
  access: z.object({ enforced: z.boolean() }),
});

export type FuentesStatus = z.infer<typeof fuentesStatusSchema>;
