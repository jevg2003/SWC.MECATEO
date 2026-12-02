import { z } from "zod";

export const briefingInput = z.strictObject({});
/** Null until the 17:05 job has written today's summary. */
export const briefingOutput = z.strictObject({
  briefing: z.strictObject({ day: z.iso.date(), text: z.string(), createdAt: z.iso.datetime() }).nullable(),
});
export type BriefingResponse = z.infer<typeof briefingOutput>;
