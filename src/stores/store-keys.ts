/** Names of the persisted stores. */
/** Chats are split by role: an Administrator's answers carry costs a User of the same browser must not read. */
export type StoreName = "alerts" | "preferences" | "watchlist" | "chats" | "chats-admin" | "chats-user";

/** Key of a persisted store before any company is bound: `cafe:<name>:v1`. */
export const storeKey = (name: StoreName) => `cafe:${name}:v1`;

/** Key of a persisted store of one company: `cafe:<companyId>:<name>:v1`. */
export const companyStoreKey = (companyId: string, name: StoreName) => `cafe:${companyId}:${name}:v1`;
