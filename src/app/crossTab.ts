import { STORAGE_KEY, parseSaved } from "./persist";
import { hydrateFromStorage } from "./hydrate";
import resetDemoData from "./resetDemoData";
import type { AppStore } from "./store";

// Keeps this tab in step with the others: when another tab saves, its data
// replaces this tab's. Invalid saves are ignored. When the key is cleared
// (Reset demo data in another tab, or localStorage.clear(), which arrives with
// a null key), this tab resets to the seed too, through the app's own reset.
// The reset listener only clears storage, which is already empty, so nothing
// is written back. If the other tab has already saved again, the key is not
// empty any more and its save's own event does the work. Returns the unsubscribe.
export const startCrossTabSync = (store: AppStore) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    if (event.key === null || event.newValue === null) {
      if (localStorage.getItem(STORAGE_KEY) === null) store.dispatch(resetDemoData());
      return;
    }
    const state = parseSaved(event.newValue);
    if (state) store.dispatch(hydrateFromStorage(state));
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
};
