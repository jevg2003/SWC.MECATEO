import { z } from "zod";

export const HEALTH_SOURCES = ["fnc", "trm", "news", "band"] as const;
export const HEALTH_STATES = ["ok", "late", "missing"] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];
export type HealthState = (typeof HEALTH_STATES)[number];

export const healthInput = z.strictObject({});
/** `message` is a short sentence for the person; the keys avoid the names the pricing leak test forbids. */
export const healthOutput = z.strictObject({
  items: z.array(
    z.strictObject({
      source: z.enum(HEALTH_SOURCES),
      state: z.enum(HEALTH_STATES),
      message: z.string(),
      checkedAt: z.iso.datetime(),
    }),
  ),
});
export type Health = z.infer<typeof healthOutput>;
