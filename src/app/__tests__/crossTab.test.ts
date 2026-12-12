import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore } from "../store";
import { startCrossTabSync } from "../crossTab";
import { PersistedState, STORAGE_KEY, saveState } from "../persist";
import { buildSeed } from "../../seed/buildSeed";
import { showNotification } from "../../features/notificationSlice";

// the real saveState, watched, so "hydrate does not save" can count calls
vi.mock("../persist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../persist")>();
  return { ...actual, saveState: vi.fn(actual.saveState) };
});

const PACKED_AT = 30_000;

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
    orders: seed.orders.map((order) =>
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
    ),
    reviews: seed.reviews.slice(1),
  };
  saveState(saved);
  const raw = localStorage.getItem(STORAGE_KEY) ?? "";
  localStorage.clear();
  vi.mocked(saveState).mockClear();
  return { raw, saved };
};

const fire = (key: string | null, newValue: string | null) =>
  window.dispatchEvent(new StorageEvent("storage", { key, newValue }));

const a10013 = (store: ReturnType<typeof setupStore>) =>
  store.getState().orders.find(({ number }) => number === "A-10013")!.shipments[0];

let stops: (() => void)[] = [];
const syncedStore = () => {
  const store = setupStore(buildSeed(0));
  stops.push(startCrossTabSync(store));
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

    // broken JSON, an older version, and another tab's Reset clearing storage
    for (const newValue of ["{", '{"version":1}', null]) {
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
    fire(null, null); // localStorage.clear() in another tab
    expect(store.getState()).toBe(before);
  });

  it("stops listening when unsubscribed", () => {
    const store = setupStore(buildSeed(0));
    const stop = startCrossTabSync(store);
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
    const { default: appStore } = await import("../store");
    const persist = await import("../persist");
    const { raw } = otherTabSave();
    fire(STORAGE_KEY, raw);
    expect(a10013(appStore).status).toBe("packed");
    vi.advanceTimersByTime(1_000);
    expect(persist.saveState).toHaveBeenCalledTimes(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
