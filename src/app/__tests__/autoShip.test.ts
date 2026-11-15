import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setupStore } from "../store";
import { AUTO_SHIP_TICK_MS, startAutoShip } from "../autoShip";
import { liveOrder, sellerState } from "../../test/sellerState";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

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
