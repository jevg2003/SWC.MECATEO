import { isAccessConfigured } from "@/lib/access-handler";
import { readFlags, type SourceFlags } from "@/infrastructure/flags";

export interface FuentesStatus {
  flags: SourceFlags;
  /** Whether the Cloudflare Access check is active. A boolean only: never the team domain or the AUD. */
  access: { enforced: boolean };
}

type StatusEnv = Parameters<typeof readFlags>[0] & Parameters<typeof isAccessConfigured>[0];

/** Booleans only: nothing here may carry a secret. */
export function buildFuentesStatus(env: StatusEnv): FuentesStatus {
  return {
    flags: readFlags(env),
    access: { enforced: isAccessConfigured(env) },
  };
}
