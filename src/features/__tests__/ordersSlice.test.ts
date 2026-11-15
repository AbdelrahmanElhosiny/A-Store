import { describe, expect, it } from "vitest";
import ordersReducer, {
  approveReturn,
  autoShipApply,
  cancelShipment,
  declineReturn,
  markDelivered,
  markPacked,
  markReturnRequested,
  markShipped,
} from "../ordersSlice";
import itemsReducer from "../itemSlice";
import { liveOrder } from "../../test/sellerState";
import { Item, Order } from "../types";

// a non-seed order o1 with one Tick & Tock shipment s1, placed at 0
const o1 = liveOrder(0, [{ id: "s1" }], { id: "o1" });
const ref = { orderId: "o1", shipmentId: "s1" };
const shipment = (orders: Order[]) => orders[0].shipments[0];
const LINES = [{ itemId: "item-tt-kids-digital-watch", quantity: 1 }];

describe("guarded shipment status", () => {
  it("markPacked moves placed to packed", () => {
    const after = ordersReducer([o1], markPacked({ ...ref, at: 5 }));
    expect(shipment(after).status).toBe("packed");
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "packed", at: 5 });
  });

  it("a transition from the wrong status is a no-op", () => {
    const packed = ordersReducer([o1], markPacked({ ...ref, at: 5 }));
    const twice = ordersReducer(packed, markPacked({ ...ref, at: 6 }));
    expect(shipment(twice).history).toHaveLength(2);

    const placed = [o1];
    expect(
      ordersReducer(placed, markShipped({ ...ref, at: 7, carrier: "Nile Express", trackingNo: "NE123456789" })),
    ).toBe(placed);

    const shipped = ordersReducer(
      packed,
      markShipped({ ...ref, at: 8, carrier: "Nile Express", trackingNo: "NE123456789" }),
    );
    expect(ordersReducer(shipped, cancelShipment({ ...ref, at: 9, lines: LINES }))).toBe(shipped);
  });

  it("markShipped sets carrier, tracking and deliverAt", () => {
    const packed = ordersReducer([o1], markPacked({ ...ref, at: 5 }));
    const after = ordersReducer(
      packed,
      markShipped({ ...ref, at: 100, carrier: "Delta Post", trackingNo: "DP123456789" }),
    );
    expect(shipment(after)).toMatchObject({
      status: "shipped",
      carrier: "Delta Post",
      trackingNo: "DP123456789",
      deliverAt: 30_100,
    });
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "shipped", at: 100 });
  });

  it("markDelivered logs the earlier of at and deliverAt", () => {
    const packed = ordersReducer([o1], markPacked({ ...ref, at: 5 }));
    const shipped = ordersReducer(
      packed,
      markShipped({ ...ref, at: 100, carrier: "Delta Post", trackingNo: "DP123456789" }),
    );
    const after = ordersReducer(shipped, markDelivered({ ...ref, at: 50_000 }));
    expect(shipment(after).status).toBe("delivered");
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "delivered", at: 30_100 });
  });

  it("cancelShipment cancels a placed or packed shipment", () => {
    const after = ordersReducer([o1], cancelShipment({ ...ref, at: 9, lines: LINES }));
    expect(shipment(after).status).toBe("cancelled");
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "cancelled", at: 9 });
  });

  it("autoShipApply skips a shipment whose status changed", () => {
    const packed = ordersReducer([o1], markPacked({ ...ref, at: 10_000 }));
    const after = ordersReducer(
      packed,
      autoShipApply([{ ...ref, from: "placed", events: [{ status: "packed", at: 20_000 }] }]),
    );
    expect(shipment(after).history).toEqual(shipment(packed).history);
  });

  it("autoShipApply adds the events, carrier, tracking and deliverAt", () => {
    const after = ordersReducer(
      [o1],
      autoShipApply([
        {
          ...ref,
          from: "placed",
          events: [
            { status: "packed", at: 20_000 },
            { status: "shipped", at: 40_000 },
          ],
          carrier: "Nile Express",
          trackingNo: "NE000000000",
          deliverAt: 70_000,
        },
      ]),
    );
    expect(shipment(after)).toMatchObject({
      status: "shipped",
      carrier: "Nile Express",
      trackingNo: "NE000000000",
      deliverAt: 70_000,
    });
    expect(shipment(after).history).toHaveLength(3);
  });
});

describe("cancels and returns", () => {
  // o1's shipment delivered at 3, as the seed stores a delivery
  const delivered = liveOrder(0, [
    {
      id: "s1",
      status: "delivered",
      history: [
        { status: "placed", at: 0 },
        { status: "packed", at: 1 },
        { status: "shipped", at: 2 },
        { status: "delivered", at: 3 },
      ],
    },
  ], { id: "o1" });

  it("cancelShipment with by: buyer records it on the event", () => {
    const after = ordersReducer([o1], cancelShipment({ ...ref, at: 9, lines: LINES, by: "buyer" }));
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "cancelled", at: 9, by: "buyer" });
  });

  it("approveReturn from delivered changes nothing", () => {
    const state = [delivered];
    expect(ordersReducer(state, approveReturn({ ...ref, at: 10, lines: LINES }))).toBe(state);
  });

  it("a second request is a no-op", () => {
    const requested = ordersReducer([delivered], markReturnRequested({ ...ref, at: 10, reason: "damaged" }));
    expect(ordersReducer(requested, markReturnRequested({ ...ref, at: 11, reason: "wrong-item" }))).toBe(requested);
  });

  it("approveReturn marks it returned, by the seller", () => {
    const requested = ordersReducer([delivered], markReturnRequested({ ...ref, at: 10, reason: "damaged" }));
    const after = ordersReducer(requested, approveReturn({ ...ref, at: 20, lines: LINES }));
    expect(shipment(after).status).toBe("returned");
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "returned", at: 20, by: "seller" });
  });

  it("declineReturn goes back to delivered with the seller's note", () => {
    const requested = ordersReducer(
      [delivered],
      markReturnRequested({ ...ref, at: 10, reason: "damaged", note: "Strap torn" }),
    );
    expect(shipment(requested).returnRequest).toEqual({ reason: "damaged", note: "Strap torn", at: 10 });
    const after = ordersReducer(requested, declineReturn({ ...ref, at: 20, note: "Worn, tags removed" }));
    expect(shipment(after).status).toBe("delivered");
    expect(shipment(after).returnRequest).toEqual({
      reason: "damaged",
      note: "Strap torn",
      at: 10,
      declinedAt: 20,
      declineNote: "Worn, tags removed",
    });
    expect(shipment(after).history.slice(-1)[0]).toEqual({ status: "delivered", at: 20, by: "seller" });
  });
});

describe("restock on cancel (itemSlice)", () => {
  const item: Item = {
    id: "tee",
    storeId: "store-carry-co",
    category: "bags",
    name: "Tee",
    description: "",
    price: 10,
    stockNum: 5,
    status: "archived",
    sku: "C-100",
    createdAt: 0,
    options: [{ name: "Size", values: ["S", "M"] }],
    variants: [
      { id: "tee-s", values: ["S"], price: 10, stockNum: 2, sku: "C-100-S" },
      { id: "tee-m", values: ["M"], price: 10, stockNum: 3, sku: "C-100-M" },
    ],
  };

  it("adds the lines back to the item and its variant, up to 9999", () => {
    const after = itemsReducer(
      [item, { ...item, id: "full", variants: undefined, options: undefined, stockNum: 9998 }],
      cancelShipment({
        ...ref,
        at: 1,
        lines: [
          { itemId: "tee", variantId: "tee-m", quantity: 2 },
          { itemId: "full", quantity: 5 },
          { itemId: "gone", quantity: 1 },
        ],
      }),
    );
    expect(after[0].stockNum).toBe(7);
    expect(after[0].variants!.map(({ stockNum }) => stockNum)).toEqual([2, 5]);
    expect(after[1].stockNum).toBe(9999);
    expect(after).toHaveLength(2);
  });

  it("an approved return restocks the same way", () => {
    const after = itemsReducer(
      [item],
      approveReturn({
        ...ref,
        at: 1,
        lines: [
          { itemId: "tee", variantId: "tee-s", variantLabel: "S", quantity: 1 },
          // the variant's values changed since: its id means another size now
          { itemId: "tee", variantId: "tee-m", variantLabel: "L", quantity: 4 },
        ],
      }),
    );
    expect(after[0].variants!.map(({ stockNum }) => stockNum)).toEqual([3, 3]);
    expect(after[0].stockNum).toBe(6);
  });
});
