/** Names of the persisted stores. */
export type StoreName = "alerts" | "preferences" | "watchlist";

/** Storage key of a persisted store: `cafe:<name>:v1`. */
export const storeKey = (name: StoreName) => `cafe:${name}:v1`;
