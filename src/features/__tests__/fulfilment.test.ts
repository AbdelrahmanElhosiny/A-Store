import { describe, expect, it } from "vitest";
import { autoShipStep, effectiveHistory, generateTrackingNo } from "../fulfilment";
import { buildSeed } from "../../seed/buildSeed";
import ordersReducer, { autoShipApply } from "../ordersSlice";
import { effectiveStatus } from "../shipmentStatus";
import { liveOrder } from "../../test/sellerState";
import { Shipment, Store } from "../types";

const R = () => 0;
const NOW = Date.UTC(2026, 10, 13, 12);
const TT = "store-tick-tock";
const CC = "store-carry-co";
const stores = buildSeed(0).stores;
const withAutoShip = (storeId: string, autoShip: boolean): Store[] =>
  stores.map((store) => (store.id === storeId ? { ...store, autoShip } : store));

describe("generateTrackingNo", () => {
  it("is the carrier's prefix and 9 digits", () => {
    expect(generateTrackingNo("Nile Express", R)).toBe("NE000000000");
    expect(generateTrackingNo("Delta Post", () => 0.999_999_999_9)).toBe("DP999999999");
    for (let i = 0; i < 50; i += 1) {
      const carrier = i % 2 ? "Nile Express" : "Delta Post";
      expect(generateTrackingNo(carrier)).toMatch(/^(NE|DP)\d{9}$/);
    }
  });
});

describe("effectiveHistory", () => {
  const shipped: Shipment = liveOrder(0, [
    {
      status: "shipped",
      history: [
        { status: "placed", at: 0 },
        { status: "shipped", at: 0 },
      ],
      deliverAt: 30_000,
    },
  ]).shipments[0];

  it("adds the delivery once deliverAt passes", () => {
    expect(effectiveHistory(shipped, 29_999).map(({ status }) => status)).not.toContain("delivered");
    expect(effectiveHistory(shipped, 30_000).slice(-1)[0]).toEqual({ status: "delivered", at: 30_000 });
  });

  it("a seeded shipped shipment without deliverAt never gets one", () => {
    const seed = buildSeed(NOW);
    const a10009 = seed.orders.find(({ number }) => number === "A-10009")!.shipments[0];
    expect(effectiveHistory(a10009, NOW + 365 * 86_400_000)).toEqual(a10009.history);
  });
});

describe("autoShipStep", () => {
  const order = liveOrder(0);
  const ref = { orderId: order.id, shipmentId: order.shipments[0].id };

  it("nothing before 20 s", () => {
    expect(autoShipStep([order], stores, null, 19_999, R)).toEqual([]);
  });

  it("placed to packed at 20 s", () => {
    expect(autoShipStep([order], stores, null, 20_000, R)).toEqual([
      { ...ref, from: "placed", events: [{ status: "packed", at: 20_000 }] },
    ]);
  });

  it("catches up two steps after the tab was closed", () => {
    expect(autoShipStep([order], stores, null, 45_000, R)).toEqual([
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
    ]);
  });

  it("steps from the last event", () => {
    const packed = liveOrder(0, [
      {
        status: "packed",
        history: [
          { status: "placed", at: 0 },
          { status: "packed", at: 30_000 },
        ],
      },
    ]);
    expect(autoShipStep([packed], stores, null, 45_000, R)).toEqual([]);
    expect(autoShipStep([packed], stores, null, 50_000, R)).toEqual([
      expect.objectContaining({ from: "packed", events: [{ status: "shipped", at: 50_000 }] }),
    ]);
  });

  it("skips the signed-in seller's store", () => {
    expect(autoShipStep([order], stores, TT, 45_000, R)).toEqual([]);
  });

  it("skips stores with Auto-ship off", () => {
    expect(autoShipStep([order], withAutoShip(TT, false), null, 45_000, R)).toEqual([]);
  });

  it("skips shipped, delivered and cancelled", () => {
    const done = (["shipped", "delivered", "cancelled"] as const).map((status, index) =>
      liveOrder(0, [{ status }], { id: `order-${index}` }),
    );
    expect(autoShipStep(done, stores, null, 100_000, R)).toEqual([]);
  });

  it("moves only its own store's shipment", () => {
    const twoStores = liveOrder(0, [{}, { storeId: CC }]);
    const changes = autoShipStep([twoStores], withAutoShip(CC, false), null, 20_000, R);
    expect(changes.map(({ shipmentId }) => shipmentId)).toEqual([twoStores.shipments[0].id]);
  });

  it("never touches seed orders", () => {
    const seed = buildSeed(NOW);
    const waiting = seed.orders.filter(({ number }) => number === "A-10012" || number === "A-10013");
    expect(waiting.flatMap(({ shipments }) => shipments).every(({ status }) => status === "placed")).toBe(true);
    expect(autoShipStep(seed.orders, seed.stores, null, NOW + 3_600_000, R)).toEqual([]);
  });

  it("a backlog moves when the seller signs out", () => {
    expect(autoShipStep([order], stores, TT, 50_000, R)).toEqual([]);
    expect(autoShipStep([order], stores, null, 50_000, R)[0].events).toEqual([
      { status: "packed", at: 20_000 },
      { status: "shipped", at: 40_000 },
    ]);
  });
});

describe("returns", () => {
  it("nothing moves a return on its own", () => {
    const history = [
      { status: "placed" as const, at: NOW - 100_000 },
      { status: "shipped" as const, at: NOW - 90_000 },
      { status: "delivered" as const, at: NOW - 60_000 },
      { status: "return-requested" as const, at: NOW - 50_000, by: "buyer" as const },
    ];
    const requested = liveOrder(NOW - 100_000, [
      { status: "return-requested", history, deliverAt: NOW - 60_000, returnRequest: { reason: "damaged", at: NOW - 50_000 } },
    ], { id: "order-requested" });
    const returned = liveOrder(NOW - 100_000, [
      {
        status: "returned",
        history: [...history, { status: "returned", at: NOW - 40_000, by: "seller" }],
        deliverAt: NOW - 60_000,
        returnRequest: { reason: "damaged", at: NOW - 50_000 },
      },
    ], { id: "order-returned" });
    const orders = [requested, returned];

    expect(autoShipStep(orders, stores, null, NOW + 3_600_000)).toEqual([]);
    expect(effectiveStatus(requested.shipments[0], NOW + 3_600_000)).toBe("return-requested");
    expect(effectiveStatus(returned.shipments[0], NOW + 3_600_000)).toBe("returned");
    const after = ordersReducer(
      orders,
      autoShipApply(
        orders.map((order) => ({
          orderId: order.id,
          shipmentId: order.shipments[0].id,
          from: "placed" as const,
          events: [{ status: "packed" as const, at: NOW }],
        })),
      ),
    );
    expect(after).toBe(orders);
  });
});
