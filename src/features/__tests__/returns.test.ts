import { describe, expect, it } from "vitest";
import ordersReducer, { declineReturn, markReturnRequested } from "../ordersSlice";
import { shipmentText } from "../orderView";
import {
  RETURN_REASONS,
  RETURN_WINDOW_MS,
  canBuyerCancel,
  canRequestReturn,
  firstDeliveredAt,
  returnClosesAt,
} from "../returns";
import { DAY_MS } from "../storeStats";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import { Order, Shipment } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const HOUR_MS = 3_600_000;
const seed = buildSeed(NOW);
const orderOf = (number: string) => seed.orders.find((o) => o.number === number)!;
const shipmentOf = (number: string, storeId?: string) =>
  orderOf(number).shipments.find((s) => !storeId || s.storeId === storeId)!;
const CC = "store-carry-co";

// a non-seed Tick & Tock parcel the clock delivered at NOW - 1000
const timerOrder = liveOrder(NOW - DAY_MS, [
  {
    id: "s1",
    status: "shipped",
    history: [
      { status: "placed", at: NOW - DAY_MS },
      { status: "packed", at: NOW - DAY_MS + 20_000 },
      { status: "shipped", at: NOW - 31_000 },
    ],
    carrier: "Nile Express",
    trackingNo: "NE123456789",
    deliverAt: NOW - 1000,
  },
], { id: "o1" });
const ref = { orderId: "o1", shipmentId: "s1" };
const only = (orders: Order[]): Shipment => orders[0].shipments[0];

describe("the return window", () => {
  it("is 14 days, with four reasons", () => {
    expect(RETURN_WINDOW_MS).toBe(14 * DAY_MS);
    expect(RETURN_REASONS.map(({ label }) => label)).toEqual([
      "Changed my mind",
      "Arrived damaged",
      "Not as described",
      "Wrong item sent",
    ]);
  });

  it("window", () => {
    const backpack = shipmentOf("A-10007", CC);
    expect(canRequestReturn(backpack, NOW)).toBe(true);
    expect(returnClosesAt(backpack, NOW)).toBe(orderOf("A-10007").placedAt + 18 * HOUR_MS + 14 * DAY_MS);

    expect(canRequestReturn(shipmentOf("A-10001"), NOW)).toBe(false);
    orderOf("A-10004").shipments.forEach((s) => expect(canRequestReturn(s, NOW)).toBe(false));

    const requested: Shipment = {
      ...backpack,
      status: "return-requested",
      history: [...backpack.history, { status: "return-requested", at: NOW - 1000, by: "buyer" }],
      returnRequest: { reason: "damaged", at: NOW - 1000 },
    };
    expect(canRequestReturn(requested, NOW)).toBe(false);
  });

  it("a timer-delivered shipment can be returned", () => {
    expect(canRequestReturn(only([timerOrder]), NOW)).toBe(true);

    const after = ordersReducer(
      [timerOrder],
      markReturnRequested({ ...ref, at: NOW, reason: "changed-mind" }),
    );
    expect(only(after).status).toBe("return-requested");
    expect(only(after).history.slice(-3)).toEqual([
      { status: "shipped", at: NOW - 31_000 },
      { status: "delivered", at: NOW - 1000 },
      { status: "return-requested", at: NOW, by: "buyer" },
    ]);
    expect(only(after).returnRequest).toEqual({ reason: "changed-mind", at: NOW });

    // still on its way at that time: nothing to return
    const early = [timerOrder];
    expect(
      ordersReducer(early, markReturnRequested({ ...ref, at: NOW - 2000, reason: "changed-mind" })),
    ).toBe(early);
  });

  it("the first delivery counts after a decline", () => {
    const requested = ordersReducer(
      [timerOrder],
      markReturnRequested({ ...ref, at: NOW, reason: "damaged", note: "Strap torn" }),
    );
    const declined = ordersReducer(
      requested,
      declineReturn({ ...ref, at: NOW + 5000, note: "Worn, tags removed" }),
    );
    const later = NOW + 10_000;
    expect(firstDeliveredAt(only(declined), later)).toBe(NOW - 1000);
    expect(firstDeliveredAt(only(declined), later)).toBe(firstDeliveredAt(only([timerOrder]), NOW));
    expect(canRequestReturn(only(declined), later)).toBe(false);
    expect(shipmentText(only(declined), "Tick & Tock", later).detail).toBe("Return declined: Worn, tags removed");
  });

  it("canBuyerCancel", () => {
    expect(canBuyerCancel(shipmentOf("A-10013"), NOW)).toBe(true);
    expect(canBuyerCancel(shipmentOf("A-10010"), NOW)).toBe(true);
    expect(canBuyerCancel(shipmentOf("A-10009"), NOW)).toBe(false);
    expect(canBuyerCancel(shipmentOf("A-10001"), NOW)).toBe(false);
  });
});
