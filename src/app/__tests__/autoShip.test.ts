import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setupStore } from "../store";
import { AUTO_SHIP_TICK_MS, startAutoShip } from "../autoShip";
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
