import type { PersistedState } from "./persist";

// The seven saved slices.
export type SliceKey = keyof PersistedState;
export const SLICE_KEYS: SliceKey[] = ["accounts", "session", "stores", "items", "orders", "reviews", "tour"];

// The slices as this tab last wrote them to storage, or read them from it.
export type SyncBase = PersistedState;

// Another tab's save, merged slice by slice into this tab's state:
// - a slice this tab hasn't changed since `base` takes the other tab's;
// - a slice only this tab changed keeps this tab's, and is listed in
//   keptLocal, so this tab saves it back;
// - a slice both tabs changed takes the other tab's: the last save wins.
// JSON is only compared for the slices this tab changed, which is rare.
export const mergeIncoming = (
  local: PersistedState,
  base: SyncBase,
  incoming: PersistedState,
): { merged: PersistedState; keptLocal: SliceKey[] } => {
  const merged = { ...incoming };
  const keptLocal: SliceKey[] = [];
  SLICE_KEYS.forEach((key) => {
    if (local[key] === base[key]) return;
    if (JSON.stringify(incoming[key]) !== JSON.stringify(base[key])) return;
    (merged as Record<SliceKey, unknown>)[key] = local[key];
    keptLocal.push(key);
  });
  return { merged, keptLocal };
};
