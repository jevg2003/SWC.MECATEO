/**
 * Server-side feature flags: each external source can be switched on or off without a code change.
 * Read from `process.env` on the server only. Never prefix them with `NEXT_PUBLIC_`: the client
 * only ever sees the result (a "source switched off" state), not the variables.
 */
export interface SourceFlags {
  /** Colombian media RSS feeds. On unless switched off. */
  newsRss: boolean;
  /** Google News RSS search. Registered but inactive (DEC-09): its terms are personal, non-commercial use. */
  googleNews: boolean;
  /** Automatic capture of the FNC daily PDF. Off until the FNC authorizes it in writing (DEC-06). */
  fncPdf: boolean;
  /** New York coffee C price from API Ninjas. On only when a key is set and the variable is not switched off. */
  nyCoffee: boolean;
}

export type SourceFlagName = keyof SourceFlags;

type Env = Record<string, string | undefined>;

const OFF_VALUES = new Set(["false", "0", "off", "no"]);
const ON_VALUES = new Set(["true", "1", "on", "yes"]);

const normalized = (value: string | undefined) => value?.trim().toLowerCase();

/** On unless the variable is explicitly `false`, `0`, `off` or `no`. */
const onByDefault = (value: string | undefined) => !OFF_VALUES.has(normalized(value) ?? "");
/** Off unless the variable is explicitly `true`, `1`, `on` or `yes`. */
const offByDefault = (value: string | undefined) => ON_VALUES.has(normalized(value) ?? "");

export function readFlags(env: Env = process.env): SourceFlags {
  return {
    newsRss: onByDefault(env.FEATURE_NEWS_RSS),
    googleNews: offByDefault(env.FEATURE_GOOGLE_NEWS),
    fncPdf: offByDefault(env.FEATURE_FNC_PDF),
    nyCoffee: Boolean(env.NINJAS_API_KEY?.trim()) && onByDefault(env.FEATURE_NY_COFFEE),
  };
}
