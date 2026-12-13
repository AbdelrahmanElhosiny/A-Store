import { PersistedState, STORAGE_KEY, parseSaved } from "./persist";
import { hydrateFromStorage } from "./hydrate";
import resetDemoData from "./resetDemoData";
import { SyncBase, mergeIncoming } from "./syncMerge";
import type { AppStore } from "./store";

export interface CrossTabSync {
  stop: () => void;
  // this tab saved `state`: its slices are no longer unsaved changes
  markSaved: (state: PersistedState) => void;
}

// the six saved slices of a state, without the rest (notification)
const persistedOf = ({ accounts, session, stores, items, orders, reviews }: PersistedState): SyncBase => ({
  accounts,
  session,
  stores,
  items,
  orders,
  reviews,
});

// Keeps this tab in step with the others. When another tab saves, its save is
// merged in slice by slice against `base`, the slices as this tab last saved
// or read them: a slice only this tab changed is kept, and saved back once
// through saveNow; any other slice takes the other tab's. Invalid saves are
// ignored. When the key is cleared (Reset demo data in another tab, or
// localStorage.clear(), which arrives with a null key), this tab resets to the
// seed too, through the app's own reset. The reset listener only clears
// storage, which is already empty, so nothing is written back. If the other
// tab has already saved again, the key is not empty any more and its save's
// own event does the work.
export const startCrossTabSync = (store: AppStore, saveNow: () => void = () => {}): CrossTabSync => {
  let base = persistedOf(store.getState());

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    if (event.key === null || event.newValue === null) {
      if (localStorage.getItem(STORAGE_KEY) === null) {
        store.dispatch(resetDemoData());
        base = persistedOf(store.getState());
      }
      return;
    }
    const incoming = parseSaved(event.newValue);
    if (!incoming) return;
    const { merged, keptLocal } = mergeIncoming(store.getState(), base, incoming);
    store.dispatch(hydrateFromStorage(merged));
    // kept slices still differ from base, so they stay unsaved until saved
    base = incoming;
    if (keptLocal.length > 0) saveNow();
  };
  window.addEventListener("storage", onStorage);
  return {
    stop: () => window.removeEventListener("storage", onStorage),
    markSaved: (state) => {
      base = persistedOf(state);
    },
  };
};
