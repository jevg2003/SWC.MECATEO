/** Names of the persisted stores. */
export type StoreName = "alerts" | "preferences" | "watchlist";

/** Key of a persisted store before any company is bound: `cafe:<name>:v1`. */
export const storeKey = (name: StoreName) => `cafe:${name}:v1`;

/** Key of a persisted store of one company: `cafe:<companyId>:<name>:v1`. */
export const companyStoreKey = (companyId: string, name: StoreName) => `cafe:${companyId}:${name}:v1`;
