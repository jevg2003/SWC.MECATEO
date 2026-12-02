import { z } from "zod";
import { defineEndpoint } from "@/server/http/define-endpoint";

// F0-6 probe. The `_probe` folder is private in the App Router, so this is never served; tests call it directly.
export const probeSpec = {
  name: "probe.echo",
  roles: ["ADMIN", "USER"],
  input: z.strictObject({ note: z.string().min(1) }),
  output: {
    ADMIN: z.strictObject({ echo: z.string(), role: z.literal("ADMIN"), secret: z.string() }),
    USER: z.strictObject({ echo: z.string(), role: z.literal("USER") }),
  },
  handler: ({ input, actor }: { input: { note: string }; actor: { role: "ADMIN" | "USER" } }) =>
    actor.role === "ADMIN" ? { echo: input.note, role: actor.role, secret: "solo-admin" } : { echo: input.note, role: actor.role },
} as const;

export const POST = defineEndpoint(probeSpec);
