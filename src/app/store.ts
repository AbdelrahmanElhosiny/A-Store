import {
  AnyAction,
  ListenerMiddlewareInstance,
  ThunkAction,
  combineReducers,
  configureStore,
  createListenerMiddleware,
} from "@reduxjs/toolkit";
import throttle from "lodash/throttle";
import accountsSlice from "../features/accountsSlice";
import sessionSlice from "../features/sessionSlice";
import storesSlice from "../features/storesSlice";
import itemSlice from "../features/itemSlice";
import ordersSlice from "../features/ordersSlice";
import reviewsSlice from "../features/reviewsSlice";
import tourSlice, { tourViewReducer } from "../features/tour/tourSlice";
import notificationSlice, {
  showNotification,
} from "../features/notificationSlice";
import { clearState, loadState, saveState } from "./persist";
import resetDemoData from "./resetDemoData";
import { startCrossTabSync } from "./crossTab";
import { SLICE_KEYS } from "./syncMerge";
import { hydrateFromStorage } from "./hydrate";

const rootReducer = combineReducers({
  accounts: accountsSlice,
  session: sessionSlice,
  stores: storesSlice,
  items: itemSlice,
  orders: ordersSlice,
  reviews: reviewsSlice,
  tour: tourSlice,
  tourView: tourViewReducer,
  notification: notificationSlice,
});

export type RootState = ReturnType<typeof rootReducer>;

// A store with the app's reducers. Tests make their own; only the app's
// store (below) passes the listener that saves to localStorage.
export const setupStore = (
  preloadedState?: Partial<RootState>,
  listener: ListenerMiddlewareInstance = createListenerMiddleware(),
) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().prepend(listener.middleware),
  });

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, AnyAction>;

// -----------------
// The app's store, from what the visitor saved last time
// -----------------
const persistListener = createListenerMiddleware();
const loaded = loadState();
const store = setupStore(loaded.state, persistListener);

// -----------------
// Saving to localStorage
// -----------------
let hasWarnedStorageFull = false;
let warningTimer: ReturnType<typeof setTimeout> | undefined;

// At most twice a second, so typing in a stepper doesn't write on every key.
// A saved state is marked as such for the cross-tab merge; a failed save
// leaves this tab's changes unsaved, so another tab's save doesn't wipe them.
// The warning waits for the current step to finish: the page that made the
// change often shows its own message next ("Smart watch added"), and the
// warning must not be replaced by it before anyone sees it.
const save = throttle(() => {
  const state = store.getState();
  if (saveState(state)) {
    sync.markSaved(state);
    return;
  }
  if (hasWarnedStorageFull) return;
  hasWarnedStorageFull = true;
  warningTimer = setTimeout(() =>
    store.dispatch(
      showNotification({
        type: "warning",
        message:
          "Browser storage is full, so new changes won't survive a refresh. Smaller pictures or Reset demo data will free space.",
      }),
    ),
  );
}, 500);

persistListener.startListening({
  predicate: (action, current, previous) => {
    const now = current as RootState;
    const before = previous as RootState;
    // another tab's save is already in storage: saving it back would loop
    return (
      !resetDemoData.match(action) &&
      !hydrateFromStorage.match(action) &&
      SLICE_KEYS.some((key) => now[key] !== before[key])
    );
  },
  effect: () => save(),
});

// A reset forgets the saved data, so the next visit starts fresh too. The
// tour's "finished" and "Don't show again" must survive it, so then the seed
// is written back in the same step: another tab never sees the key empty.
persistListener.startListening({
  actionCreator: resetDemoData,
  effect: () => {
    save.cancel();
    clearTimeout(warningTimer);
    clearState();
    const state = store.getState();
    if ((state.tour.isDone || state.tour.isMuted) && saveState(state))
      sync.markSaved(state);
    hasWarnedStorageFull = false;
  },
});

// Data from an older version was dropped: forget it, so the message shows
// only once, and tell the visitor why their changes are gone.
if (loaded.droppedOld) {
  clearState();
  store.dispatch(
    showNotification({
      type: "info",
      message: "The demo was updated, so your saved changes were reset.",
    }),
  );
}

// don't lose the last half second of changes when the tab closes
window.addEventListener("pagehide", () => save.flush());
// a hidden tab gives up Auto-ship; the tab taking over reads storage, so the
// latest orders must already be there
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") save.flush();
});

// another tab's save is merged into this one, so two open tabs stay in step;
// a change only this tab made is kept and saved back
const sync = startCrossTabSync(store, () => save());
export const stopCrossTabSync = sync.stop;

// Auto-ship (demo) ticks for this store only, never inside setupStore. Its
// code loads on its own, off the first paint; tests import this module for
// setupStore, so the app's own tick stays off there.
if (import.meta.env.MODE !== "test") {
  import("./autoShip")
    .then(({ startAutoShip }) => startAutoShip(store))
    .catch((e) => console.error("Auto-ship failed to start", e));
}

export default store;
