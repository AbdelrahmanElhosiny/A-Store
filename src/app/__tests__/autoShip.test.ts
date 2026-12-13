import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setupStore } from "../store";
import { AUTO_SHIP_LOCK, AUTO_SHIP_TICK_MS, startAutoShip } from "../autoShip";
import { liveOrder, sellerState } from "../../test/sellerState";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("ticks every second, moving a new order along until stopped", () => {
  expect(AUTO_SHIP_TICK_MS).toBe(1_000);
  // Mona is signed out, so her store's new order moves on its own
  const state = sellerState(null, 0);
  const order = liveOrder(0);
  const store = setupStore({ ...state, orders: [...state.orders!, order] });
  const shipment = () => store.getState().orders.find(({ id }) => id === order.id)!.shipments[0];
  const dispatch = vi.spyOn(store, "dispatch");

  const stop = startAutoShip(store, 1_000);
  // the first run is straight away
  expect(dispatch).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(20_000);
  expect(shipment().status).toBe("packed");

  vi.advanceTimersByTime(20_000);
  expect(shipment()).toMatchObject({ status: "shipped", deliverAt: 70_000 });

  stop();
  const calls = dispatch.mock.calls.length;
  expect(calls).toBeGreaterThan(40);
  vi.advanceTimersByTime(60_000);
  expect(dispatch).toHaveBeenCalledTimes(calls);
});

it("pauses while hidden, so only the visible tab moves orders", () => {
  let visibility: DocumentVisibilityState = "hidden";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  const state = sellerState(null, 0);
  const order = liveOrder(0);
  const store = setupStore({ ...state, orders: [...state.orders!, order] });
  const shipment = () => store.getState().orders.find(({ id }) => id === order.id)!.shipments[0];

  const stop = startAutoShip(store);
  vi.advanceTimersByTime(60_000);
  expect(shipment().status).toBe("placed");

  visibility = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(1_000);
  // it catches up, with each step backfilled 20 s after the last
  expect(shipment().status).toBe("shipped");
  expect(shipment().history.map(({ status, at }) => [status, at])).toEqual([
    ["placed", 0],
    ["packed", 20_000],
    ["shipped", 40_000],
  ]);
  stop();
});

// A fake Web Locks manager: exclusive per name, first in first out, held until
// the callback's promise settles, and aborting a queued request rejects it.
const fakeLocks = () => {
  const held = new Set<string>();
  const queue: Array<{ name: string; grant: () => void }> = [];
  const next = (name: string) => {
    const i = queue.findIndex((q) => q.name === name);
    if (i >= 0 && !held.has(name)) queue.splice(i, 1)[0].grant();
  };
  const manager = {
    request: (name: string, options: { signal?: AbortSignal }, callback: () => Promise<unknown> | void) =>
      new Promise((resolve, reject) => {
        const entry = {
          name,
          grant: () => {
            held.add(name);
            Promise.resolve()
              .then(callback)
              .then(resolve, reject)
              .finally(() => {
                held.delete(name);
                next(name);
              });
          },
        };
        options.signal?.addEventListener("abort", () => {
          const i = queue.indexOf(entry);
          if (i >= 0) {
            queue.splice(i, 1);
            reject(new DOMException("aborted", "AbortError"));
          }
        });
        queue.push(entry);
        next(name);
      }),
  };
  return { manager: manager as unknown as LockManager, held };
};
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

it("with two tabs only the lock holder runs Auto-ship", async () => {
  const { manager } = fakeLocks();
  const a = setupStore();
  const b = setupStore();
  const dispatchA = vi.spyOn(a, "dispatch");
  const dispatchB = vi.spyOn(b, "dispatch");
  const stopA = startAutoShip(a, AUTO_SHIP_TICK_MS, manager);
  const stopB = startAutoShip(b, AUTO_SHIP_TICK_MS, manager);
  await flush();
  vi.advanceTimersByTime(3 * AUTO_SHIP_TICK_MS);
  await flush();
  expect(dispatchA).toHaveBeenCalled();
  expect(dispatchB).not.toHaveBeenCalled();
  stopA();
  stopB();
});

it("the other tab takes over when the running one stops", async () => {
  const { manager } = fakeLocks();
  const a = setupStore();
  const b = setupStore();
  const dispatchB = vi.spyOn(b, "dispatch");
  const stopA = startAutoShip(a, AUTO_SHIP_TICK_MS, manager);
  const stopB = startAutoShip(b, AUTO_SHIP_TICK_MS, manager);
  await flush();
  vi.advanceTimersByTime(AUTO_SHIP_TICK_MS);
  await flush();
  expect(dispatchB).not.toHaveBeenCalled();
  stopA();
  await flush();
  vi.advanceTimersByTime(AUTO_SHIP_TICK_MS);
  await flush();
  expect(dispatchB).toHaveBeenCalled();
  stopB();
});

it("a hidden tab gives the lock back and takes it again when shown", async () => {
  const { manager, held } = fakeLocks();
  const store = setupStore();
  const dispatch = vi.spyOn(store, "dispatch");
  const show = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  const stop = startAutoShip(store, AUTO_SHIP_TICK_MS, manager);
  await flush();
  expect(held.has(AUTO_SHIP_LOCK)).toBe(true);

  show("hidden");
  await flush();
  expect(held.size).toBe(0);
  dispatch.mockClear();

  show("visible");
  await flush();
  expect(held.has(AUTO_SHIP_LOCK)).toBe(true);
  expect(dispatch).toHaveBeenCalledTimes(1);
  stop();
  await flush();
  expect(held.size).toBe(0);
  delete (document as { visibilityState?: unknown }).visibilityState;
});

it("a catch-up run that throws still gives the lock up, and the next tab takes over", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { manager, held } = fakeLocks();
  const a = setupStore();
  const b = setupStore();
  const dispatchA = vi.spyOn(a, "dispatch").mockImplementationOnce(() => {
    throw new Error("boom");
  });
  const dispatchB = vi.spyOn(b, "dispatch");
  const stopA = startAutoShip(a, AUTO_SHIP_TICK_MS, manager);
  await flush();
  // A's first run threw, so its lock callback ended and the lock is free
  expect(held.size).toBe(0);
  dispatchA.mockClear();
  const stopB = startAutoShip(b, AUTO_SHIP_TICK_MS, manager);
  await flush();
  vi.advanceTimersByTime(3 * AUTO_SHIP_TICK_MS);
  await flush();
  expect(dispatchB).toHaveBeenCalled();
  expect(dispatchA).not.toHaveBeenCalled();
  stopA();
  stopB();
});
