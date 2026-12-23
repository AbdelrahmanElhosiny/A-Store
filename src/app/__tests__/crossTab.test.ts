import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore, stopCrossTabSync } from "../store";
import { startCrossTabSync } from "../crossTab";
import { PersistedState, STORAGE_KEY, saveState } from "../persist";
import { buildSeed } from "../../seed/buildSeed";
import { showNotification } from "../../features/notificationSlice";
import { adjustStock } from "../../features/itemSlice";
import { markPacked } from "../../features/ordersSlice";
import resetDemoData from "../resetDemoData";
import { NO_TOUR, finishTour, muteTour, startTour } from "../../features/tour/tourSlice";

// the real saveState, watched, so "hydrate does not save" can count calls
vi.mock("../persist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../persist")>();
  return { ...actual, saveState: vi.fn(actual.saveState) };
});

// Importing setupStore loads the app's own store, which syncs too: stop it,
// so each test hears only the tabs it starts.
stopCrossTabSync();

const PACKED_AT = 30_000;

// A-10013's shipment packed by Tick & Tock
const packedA10013 = (orders: PersistedState["orders"]): PersistedState["orders"] =>
  orders.map((order) =>
    order.number === "A-10013"
      ? {
          ...order,
          shipments: order.shipments.map((shipment) => ({
            ...shipment,
            status: "packed" as const,
            history: [...shipment.history, { status: "packed" as const, at: PACKED_AT, by: "seller" as const }],
          })),
        }
      : order,
  );

// the string another tab's save puts in storage, which is left empty again
const savedRaw = (state: PersistedState) => {
  saveState(state);
  const raw = localStorage.getItem(STORAGE_KEY) ?? "";
  localStorage.clear();
  vi.mocked(saveState).mockClear();
  return raw;
};

// What the other tab saved: Tick & Tock packed A-10013, and every other
// persisted slice changed too, so each one is seen to be replaced.
const otherTabSave = (): { raw: string; saved: PersistedState } => {
  const seed = buildSeed(0);
  const saved: PersistedState = {
    accounts: seed.accounts.map((account) =>
      account.id === "acc-ahmed" ? { ...account, name: "Ahmed K." } : account,
    ),
    session: { ...seed.session, buyerId: "acc-ahmed" },
    stores: seed.stores.map((store) =>
      store.id === "store-tick-tock" ? { ...store, autoShip: !store.autoShip } : store,
    ),
    items: seed.items.slice(1),
    orders: packedA10013(seed.orders),
    reviews: seed.reviews.slice(1),
    tour: { ...NO_TOUR, quietSince: 1 },
  };
  return { raw: savedRaw(saved), saved };
};

// What the other tab saved when it only packed A-10013: every other slice is
// `from`'s (the seed's by default), as this tab has it before any change.
const ordersOnlySave = (from: PersistedState = buildSeed(0)) =>
  savedRaw({ ...from, orders: packedA10013(from.orders) });

const fire = (key: string | null, newValue: string | null) =>
  window.dispatchEvent(new StorageEvent("storage", { key, newValue }));

const a10013 = (store: ReturnType<typeof setupStore>) =>
  store.getState().orders.find(({ number }) => number === "A-10013")!.shipments[0];

// a local change to the items slice only: one item without variants loses a unit
const stockedItem = (store: ReturnType<typeof setupStore>) =>
  store.getState().items.find(({ variants }) => !variants?.length)!;
const takeOneFromStock = (store: ReturnType<typeof setupStore>) => {
  const { id, stockNum } = stockedItem(store);
  store.dispatch(adjustStock({ ids: [id], by: -1 }));
  return { id, stockNum: stockNum - 1 };
};
const stockOf = (store: ReturnType<typeof setupStore>, itemId: string) =>
  store.getState().items.find(({ id }) => id === itemId)!.stockNum;

let stops: (() => void)[] = [];
const syncedStore = () => {
  const store = setupStore(buildSeed(0));
  stops.push(startCrossTabSync(store).stop);
  return store;
};

beforeEach(() => {
  stops = [];
});
afterEach(() => {
  stops.forEach((stop) => stop());
  vi.useRealTimers();
});

describe("two tabs", () => {
  it("a storage event replaces the persisted slices", () => {
    const store = syncedStore();
    store.dispatch(showNotification({ type: "info", message: "Kept" }));
    const notification = store.getState().notification;
    expect(a10013(store).status).toBe("placed");

    const { raw, saved } = otherTabSave();
    fire(STORAGE_KEY, raw);

    const state = store.getState();
    expect(a10013(store)).toMatchObject({ status: "packed" });
    const { history } = a10013(store);
    expect(history[history.length - 1]).toEqual({ status: "packed", at: PACKED_AT, by: "seller" });
    expect(state.accounts).toEqual(saved.accounts);
    expect(state.session).toEqual(saved.session);
    expect(state.stores).toEqual(saved.stores);
    expect(state.items).toEqual(saved.items);
    expect(state.orders).toEqual(saved.orders);
    expect(state.reviews).toEqual(saved.reviews);
    expect(state.tour).toEqual(saved.tour);
    expect(state.notification).toBe(notification);
  });

  it("a save without reviews hydrates them as none", () => {
    const store = syncedStore();
    const { raw } = otherTabSave();
    const data = JSON.parse(raw);
    delete data.reviews;
    fire(STORAGE_KEY, JSON.stringify(data));
    expect(store.getState().reviews).toEqual([]);
    expect(a10013(store).status).toBe("packed");
  });

  it("ignores invalid saves", () => {
    const store = syncedStore();
    const before = store.getState();
    const dispatch = vi.spyOn(store, "dispatch");

    // broken JSON and an older version
    for (const newValue of ["{", '{"version":1}']) {
      fire(STORAGE_KEY, newValue);
      expect(store.getState()).toBe(before);
    }
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("ignores other keys", () => {
    const store = syncedStore();
    const before = store.getState();
    const { raw } = otherTabSave();
    fire("a-store-theme", raw);
    expect(store.getState()).toBe(before);
  });

  it("another tab's Reset (the key cleared) resets this tab to the seed", () => {
    const store = syncedStore();
    const { raw } = otherTabSave();
    fire(STORAGE_KEY, raw);
    expect(a10013(store).status).toBe("packed");
    store.dispatch(showNotification({ type: "info", message: "Kept" }));

    fire(STORAGE_KEY, null);

    const seed = buildSeed(Date.now());
    expect(store.getState().accounts.map(({ id }) => id)).toEqual(seed.accounts.map(({ id }) => id));
    expect(store.getState().session.buyerId).toBe(seed.session.buyerId);
    expect(a10013(store).status).toBe("placed");
    expect(store.getState().notification.message).toBe("Kept");
  });

  it("localStorage.clear() elsewhere (no key) resets this tab too", () => {
    const store = syncedStore();
    fire(STORAGE_KEY, otherTabSave().raw);
    expect(a10013(store).status).toBe("packed");
    fire(null, null);
    expect(a10013(store).status).toBe("placed");
  });

  it("does not reset when a newer save is already in storage", () => {
    const store = syncedStore();
    const { raw } = otherTabSave();
    fire(STORAGE_KEY, raw);
    localStorage.setItem(STORAGE_KEY, raw); // the other tab saved again after its Reset
    fire(STORAGE_KEY, null);
    expect(a10013(store).status).toBe("packed");
    localStorage.clear();
  });

  it("a reset from another tab does not save back", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { default: appStore, stopCrossTabSync } = await import("../store");
    stops.push(stopCrossTabSync);
    const persist = await import("../persist");
    fire(STORAGE_KEY, otherTabSave().raw);
    expect(a10013(appStore).status).toBe("packed");
    fire(STORAGE_KEY, null);
    expect(a10013(appStore).status).toBe("placed");
    vi.advanceTimersByTime(1_000);
    expect(persist.saveState).toHaveBeenCalledTimes(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("a reset with done or muted writes the seed and those flags back at once", async () => {
    for (const [flag, kept] of [
      [finishTour(), { isDone: true }],
      [muteTour(), { isMuted: true }],
    ] as const) {
      vi.useFakeTimers();
      vi.resetModules();
      const { default: appStore, stopCrossTabSync } = await import("../store");
      stops.push(stopCrossTabSync);
      appStore.dispatch(flag);
      appStore.dispatch(startTour({ at: 5 }));
      const { id } = takeOneFromStock(appStore);
      appStore.dispatch(resetDemoData(Date.now()));

      // no timers advanced: another tab must never see the key empty
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      expect(saved.tour).toEqual({ ...NO_TOUR, ...kept });
      // the seed's stock, not the one taken before the reset
      expect(saved.items.find((item: { id: string }) => item.id === id).stockNum).toBe(
        stockOf(setupStore(buildSeed(0)), id),
      );
      expect(stockOf(appStore, id)).toBe(stockOf(setupStore(buildSeed(0)), id));
      vi.advanceTimersByTime(1_000);
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual(saved);
      vi.useRealTimers();
      localStorage.clear();
    }
  });

  it("a reset with neither flag leaves storage empty", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { default: appStore, stopCrossTabSync } = await import("../store");
    stops.push(stopCrossTabSync);
    appStore.dispatch(startTour({ at: 5 }));
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    appStore.dispatch(resetDemoData(Date.now()));
    vi.advanceTimersByTime(1_000);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("another tab's Reset with a flag: the clear event, then the save event, end on the seed with the flag", () => {
    const store = syncedStore();
    fire(STORAGE_KEY, otherTabSave().raw);
    expect(a10013(store).status).toBe("packed");

    const reset = { ...buildSeed(0), tour: { ...NO_TOUR, isMuted: true } };
    saveState(reset);
    const raw = localStorage.getItem(STORAGE_KEY) ?? "";
    // both events arrive once the other tab has written again
    fire(STORAGE_KEY, null);
    fire(STORAGE_KEY, raw);

    expect(a10013(store).status).toBe("placed");
    expect(store.getState().session.buyerId).toBeNull();
    expect(store.getState().tour).toEqual(reset.tour);
    localStorage.clear();
  });

  it("stops listening when unsubscribed", () => {
    const store = setupStore(buildSeed(0));
    const { stop } = startCrossTabSync(store);
    stop();
    const before = store.getState();
    fire(STORAGE_KEY, otherTabSave().raw);
    expect(store.getState()).toBe(before);
  });

  it("hydrate does not save", async () => {
    // The app's own store is the one that saves, and it syncs on its own.
    // A fresh copy, so earlier tests' events haven't started its throttle.
    vi.useFakeTimers();
    vi.resetModules();
    const { default: appStore, stopCrossTabSync } = await import("../store");
    stops.push(stopCrossTabSync);
    const persist = await import("../persist");
    const { raw } = otherTabSave();
    fire(STORAGE_KEY, raw);
    expect(a10013(appStore).status).toBe("packed");
    vi.advanceTimersByTime(1_000);
    expect(persist.saveState).toHaveBeenCalledTimes(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe("two tabs changing things at once", () => {
  const syncedWithSaveNow = () => {
    const store = setupStore(buildSeed(0));
    const saveNow = vi.fn();
    const sync = startCrossTabSync(store, saveNow);
    stops.push(sync.stop);
    return { store, saveNow, sync };
  };

  it("keeps this tab's unsaved change and saves it back", () => {
    const { store, saveNow } = syncedWithSaveNow();
    const { id, stockNum } = takeOneFromStock(store);

    fire(STORAGE_KEY, ordersOnlySave());

    expect(a10013(store).status).toBe("packed");
    expect(stockOf(store, id)).toBe(stockNum);
    expect(saveNow).toHaveBeenCalledTimes(1);
  });

  it("a save that changes a slice this tab also changed does not save back", () => {
    const { store, saveNow } = syncedWithSaveNow();
    const other = store
      .getState()
      .orders.find(({ number, shipments }) => number !== "A-10013" && shipments[0].status === "placed")!;
    store.dispatch(markPacked({ orderId: other.id, shipmentId: other.shipments[0].id, at: PACKED_AT }));

    fire(STORAGE_KEY, ordersOnlySave());

    expect(a10013(store).status).toBe("packed");
    // the later save wins the orders slice
    expect(store.getState().orders.find(({ id }) => id === other.id)!.shipments[0].status).toBe("placed");
    expect(saveNow).not.toHaveBeenCalled();
  });

  it("a kept change settles in one round", () => {
    const a = syncedWithSaveNow();
    takeOneFromStock(a.store);
    fire(STORAGE_KEY, ordersOnlySave());
    expect(a.saveNow).toHaveBeenCalledTimes(1);
    // A's merged save; a tab doesn't hear its own saves
    const raw = savedRaw(a.store.getState());
    a.sync.stop();

    const b = syncedWithSaveNow();
    fire(STORAGE_KEY, raw);

    expect(b.saveNow).not.toHaveBeenCalled();
    expect(b.store.getState().items).toEqual(a.store.getState().items);
    expect(a10013(b.store).status).toBe("packed");
  });

  it("after this tab saves, its saved slices are not kept again", () => {
    const { store, saveNow, sync } = syncedWithSaveNow();
    takeOneFromStock(store);
    sync.markSaved(store.getState());

    fire(STORAGE_KEY, ordersOnlySave(store.getState()));

    expect(a10013(store).status).toBe("packed");
    expect(saveNow).not.toHaveBeenCalled();
  });

  it("after this tab saves, another tab's save is merged against that save", () => {
    // the change is in storage now, so a save with the seed's items is the
    // other tab's later change, not something this tab has to put back
    const { store, saveNow, sync } = syncedWithSaveNow();
    const { id } = takeOneFromStock(store);
    sync.markSaved(store.getState());

    fire(STORAGE_KEY, ordersOnlySave());

    expect(stockOf(store, id)).toBe(stockedItem(setupStore(buildSeed(0))).stockNum);
    expect(saveNow).not.toHaveBeenCalled();
  });

  it("after a Reset from another tab, the next save is merged against the seed", () => {
    const { store, saveNow } = syncedWithSaveNow();
    const { id } = takeOneFromStock(store);

    fire(STORAGE_KEY, null);
    fire(STORAGE_KEY, ordersOnlySave());

    expect(a10013(store).status).toBe("packed");
    expect(stockOf(store, id)).toBe(stockedItem(setupStore(buildSeed(0))).stockNum);
    expect(saveNow).not.toHaveBeenCalled();
  });

  it("storage full: another tab's save keeps this tab's unsaved change", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { default: appStore, stopCrossTabSync } = await import("../store");
    stops.push(stopCrossTabSync);
    const persist = await import("../persist");
    const raw = ordersOnlySave(appStore.getState());
    // the same mock as this file's saveState: put the real one back after
    const watched = vi.mocked(persist.saveState);
    const real = watched.getMockImplementation()!;
    watched.mockImplementation(() => false);
    stops.push(() => watched.mockImplementation(real));

    const { id, stockNum } = takeOneFromStock(appStore);
    vi.advanceTimersByTime(1_000);
    expect(persist.saveState).toHaveBeenCalled();

    fire(STORAGE_KEY, raw);

    expect(a10013(appStore).status).toBe("packed");
    expect(stockOf(appStore, id)).toBe(stockNum);
  });
});
