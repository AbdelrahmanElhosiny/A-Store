import { STORAGE_KEY, parseSaved } from "./persist";
import { hydrateFromStorage } from "./hydrate";
import type { AppStore } from "./store";

// Keeps this tab in step with the others: when another tab saves, its data
// replaces this tab's. Invalid saves are ignored, and so is a cleared key
// (Reset demo data in another tab): this tab's next change saves its own
// state again. Returns the unsubscribe.
export const startCrossTabSync = (store: AppStore) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || event.newValue === null) return;
    const state = parseSaved(event.newValue);
    if (state) store.dispatch(hydrateFromStorage(state));
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
};
