import { companyStoreKey, storeKey, type StoreName } from "./store-keys";

interface PersistedStore {
  persist: {
    setOptions(options: { name: string }): void;
  };
}

/**
 * Points a persisted store at the data of a company; the caller rehydrates it. The initial company inherits,
 * once, what the browser saved before companies existed (nothing is deleted).
 */
export function bindStoreToCompany(
  store: PersistedStore,
  companyId: string,
  name: StoreName,
  { inherit = false, storage = window.localStorage }: { inherit?: boolean; storage?: Pick<Storage, "getItem" | "setItem"> } = {},
): void {
  const key = companyStoreKey(companyId, name);
  if (inherit) {
    try {
      const old = storage.getItem(storeKey(name));
      if (old !== null && storage.getItem(key) === null) storage.setItem(key, old);
    } catch {
      // Blocked or full storage: the store starts from its defaults.
    }
  }
  store.persist.setOptions({ name: key });
}
