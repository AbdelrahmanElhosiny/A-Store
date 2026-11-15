import { describe, expect, it } from "vitest";
import {
  ORDER_STATUS_LABEL,
  TRACK_STEPS,
  hasPendingDelivery,
  orderTotals,
  shipmentText,
  trackStepIndex,
} from "../orderView";
import { orderSummaryStatus } from "../shipmentStatus";
import { buildSeed } from "../../seed/buildSeed";
import { formatDateTime } from "../../utils/formatWhen";
import { Order, Shipment, ShipmentStatus } from "../types";

const STORE = "Tick & Tock";
const PLACED_AT = new Date(2026, 10, 10, 9, 0).getTime();
const DELIVERED_AT = new Date(2026, 10, 12, 15, 30).getTime();
const NOW = new Date(2026, 10, 14).getTime();

const shipment = (status: ShipmentStatus, extra: Partial<Shipment> = {}): Shipment => ({
  id: `s-${status}`,
  storeId: "store-tick-tock",
  lines: [{ itemId: "item-tt-smart-watch", name: "Smart watch", price: 129, quantity: 1 }],
  status,
  history: [{ status: "placed", at: PLACED_AT }],
  deliveryFee: 0,
  ...extra,
});
const sent = { carrier: "Nile Express", trackingNo: "NE482915063" };

const order = (shipments: Shipment[]): Order => ({
  id: "o1",
  number: "A-10020",
  buyerId: "acc-ahmed",
  placedAt: PLACED_AT,
  shipTo: {} as Order["shipTo"],
  payment: { kind: "cod", label: "Cash on delivery" },
  shipments,
  isSeed: false,
});

describe("shipmentText", () => {
  it.each([
    ["placed", {}, "Order placed, waiting for the store", null],
    ["packed", {}, "Being packed by Tick & Tock", null],
    ["shipped", sent, "On its way", "Nile Express · NE482915063"],
    ["shipped", {}, "On its way", null],
    ["cancelled", {}, "Cancelled", null],
  ] as const)("%s %j", (status, extra, headline, detail) => {
    expect(shipmentText(shipment(status, extra), STORE, NOW)).toEqual({ headline, detail });
  });

  it("delivered: the time of the first delivered event, and the tracking", () => {
    const delivered = shipment("delivered", {
      ...sent,
      history: [
        { status: "placed", at: PLACED_AT },
        { status: "shipped", at: PLACED_AT + 1000 },
        { status: "delivered", at: DELIVERED_AT },
      ],
    });
    expect(shipmentText(delivered, STORE, NOW)).toEqual({
      headline: `Delivered ${formatDateTime(DELIVERED_AT)}`,
      detail: "Nile Express · NE482915063",
    });
  });

  it("a shipped parcel reads as delivered once its deliverAt passes", () => {
    const parcel = shipment("shipped", { ...sent, deliverAt: 1000 });
    expect(shipmentText(parcel, STORE, 999).headline).toBe("On its way");
    expect(shipmentText(parcel, STORE, 1000)).toEqual({
      headline: `Delivered ${formatDateTime(1000)}`,
      detail: "Nile Express · NE482915063",
    });
  });
});

describe("shipmentText: cancels and returns", () => {
  const history = [
    { status: "placed" as const, at: PLACED_AT },
    { status: "shipped" as const, at: PLACED_AT + 1000 },
    { status: "delivered" as const, at: DELIVERED_AT },
  ];
  const REQUESTED_AT = DELIVERED_AT + 60_000;
  const request = { reason: "damaged" as const, at: REQUESTED_AT };
  const requestedHistory = [...history, { status: "return-requested" as const, at: REQUESTED_AT, by: "buyer" as const }];

  it("return requested: waiting for the store", () => {
    const s = shipment("return-requested", { ...sent, history: requestedHistory, returnRequest: request });
    expect(shipmentText(s, STORE, NOW)).toEqual({
      headline: "Return requested",
      detail: "Waiting for Tick & Tock to approve it",
    });
  });

  it("returned: when it was approved", () => {
    const APPROVED_AT = REQUESTED_AT + 60_000;
    const s = shipment("returned", {
      ...sent,
      history: [...requestedHistory, { status: "returned", at: APPROVED_AT, by: "seller" }],
      returnRequest: request,
    });
    expect(shipmentText(s, STORE, NOW)).toEqual({
      headline: "Returned",
      detail: `Return approved ${formatDateTime(APPROVED_AT)}`,
    });
  });

  it("declined: the first delivery's time, and the seller's note", () => {
    const DECLINED_AT = REQUESTED_AT + 60_000;
    const s = shipment("delivered", {
      ...sent,
      history: [...requestedHistory, { status: "delivered", at: DECLINED_AT, by: "seller" }],
      returnRequest: { ...request, declinedAt: DECLINED_AT, declineNote: "Worn, tags removed" },
    });
    expect(shipmentText(s, STORE, NOW)).toEqual({
      headline: `Delivered ${formatDateTime(DELIVERED_AT)}`,
      detail: "Return declined: Worn, tags removed",
    });
  });

  it("cancelled by the buyer says so; by the seller, nothing more", () => {
    const byBuyer = shipment("cancelled", {
      history: [{ status: "placed", at: PLACED_AT }, { status: "cancelled", at: PLACED_AT + 1000, by: "buyer" }],
    });
    expect(shipmentText(byBuyer, STORE, NOW)).toEqual({ headline: "Cancelled", detail: "You cancelled these items" });
    const bySeller = shipment("cancelled", {
      history: [{ status: "placed", at: PLACED_AT }, { status: "cancelled", at: PLACED_AT + 1000, by: "seller" }],
    });
    expect(shipmentText(bySeller, STORE, NOW)).toEqual({ headline: "Cancelled", detail: null });
  });
});

describe("the status line", () => {
  it("has four steps", () => {
    expect(TRACK_STEPS.map(({ label }) => label)).toEqual(["Placed", "Packed", "Shipped", "Delivered"]);
  });

  it.each([
    ["placed", 0],
    ["packed", 1],
    ["shipped", 2],
    ["delivered", 3],
    ["return-requested", 3],
    ["returned", 3],
    ["cancelled", -1],
  ] as const)("%s is step %i", (status, index) => {
    expect(trackStepIndex(status)).toBe(index);
  });
});

describe("the order's status", () => {
  it("labels every summary status", () => {
    expect(ORDER_STATUS_LABEL).toEqual({
      placed: "Placed",
      "in-progress": "Being packed",
      "partly-shipped": "Partly shipped",
      shipped: "Shipped",
      delivered: "Delivered",
      cancelled: "Cancelled",
    });
  });

  it("one shipment shipped and one placed is partly shipped", () => {
    const partly = order([shipment("shipped", sent), shipment("placed")]);
    expect(ORDER_STATUS_LABEL[orderSummaryStatus(partly, NOW)]).toBe("Partly shipped");
  });

  it("the seed's A-10008, shipped and delivered, reads Shipped", () => {
    const seed = buildSeed(NOW);
    const a10008 = seed.orders.find(({ number }) => number === "A-10008")!;
    expect(a10008.shipments.map(({ status }) => status)).toEqual(["shipped", "delivered"]);
    expect(ORDER_STATUS_LABEL[orderSummaryStatus(a10008, NOW)]).toBe("Shipped");
  });
});

describe("hasPendingDelivery", () => {
  it("is true only while a shipped parcel's deliverAt is in the future", () => {
    expect(hasPendingDelivery([order([shipment("shipped", { deliverAt: 2000 })])], 1999)).toBe(true);
    expect(hasPendingDelivery([order([shipment("shipped", { deliverAt: 2000 })])], 2000)).toBe(false);
    // a seeded shipped parcel has no deliverAt: nothing to wait for
    expect(hasPendingDelivery([order([shipment("shipped")])], 0)).toBe(false);
    expect(hasPendingDelivery([order([shipment("placed", { deliverAt: 2000 })])], 0)).toBe(false);
    expect(hasPendingDelivery([], 0)).toBe(false);
  });
});

describe("orderTotals", () => {
  it("leaves cancelled shipments out", () => {
    const totals = orderTotals(
      order([
        shipment("placed", {
          lines: [
            { itemId: "a", name: "A", price: 10, quantity: 2 },
            { itemId: "b", name: "B", price: 5, quantity: 1 },
          ],
          deliveryFee: 3,
        }),
        shipment("cancelled", {
          lines: [{ itemId: "c", name: "C", price: 99, quantity: 4 }],
          deliveryFee: 7,
        }),
      ]),
    );
    expect(totals).toEqual({ units: 3, itemsTotal: 25, delivery: 3, total: 28 });
  });
});

it("orderTotals keeps a returned shipment: the buyer paid for it", () => {
  const seed = buildSeed(NOW);
  const a10007 = seed.orders.find(({ number }) => number === "A-10007")!;
  const returned = { ...a10007, shipments: a10007.shipments.map((s) => ({ ...s, status: "returned" as const })) };
  expect(orderTotals(returned).total).toBe(65);
});
