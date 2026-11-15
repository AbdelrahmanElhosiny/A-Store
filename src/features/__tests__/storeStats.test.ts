import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import type { StoreShipment } from "../sellerOrders";
import {
  DAY_MS,
  PERIODS,
  parsePeriod,
  periodRange,
  storeFigures,
  storeTodo,
  topProducts,
} from "../storeStats";
import { Item, Order } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const seed = buildSeed(NOW);
const TT = "store-tick-tock";

// one store's shipments with their orders, newest first (as
// selectShipmentsForStore gives them)
const entriesOf = (orders: Order[], storeId: string): StoreShipment[] =>
  [...orders]
    .sort((a, b) => b.placedAt - a.placedAt)
    .flatMap((order) =>
      order.shipments
        .filter((shipment) => shipment.storeId === storeId)
        .map((shipment) => ({ order, shipment })),
    );
const tt = entriesOf(seed.orders, TT);
const ttItems = seed.items.filter(({ storeId }) => storeId === TT);

describe("storeFigures", () => {
  it("all time (and 30 days)", () => {
    const all = { revenue: 558, orders: 6, units: 8, averageOrderValue: 93 };
    expect(storeFigures(tt, 0, NOW)).toEqual(all);
    expect(storeFigures(tt, NOW - 30 * DAY_MS, NOW)).toEqual(all);
  });

  it("7 days", () => {
    expect(storeFigures(tt, NOW - 7 * DAY_MS, NOW)).toEqual({
      revenue: 404, orders: 4, units: 6, averageOrderValue: 101,
    });
  });

  it("last 24 hours", () => {
    expect(storeFigures(tt, NOW - DAY_MS, NOW)).toEqual({
      revenue: 177, orders: 2, units: 3, averageOrderValue: 88.5,
    });
  });

  it("Hearth Lane all time", () => {
    expect(storeFigures(entriesOf(seed.orders, "store-hearth-lane"), 0, NOW)).toEqual({
      revenue: 217, orders: 4, units: 9, averageOrderValue: 54.25,
    });
  });

  it("cancelled is excluded", () => {
    const entries = tt.map((entry) =>
      entry.order.number === "A-10013"
        ? { ...entry, shipment: { ...entry.shipment, status: "cancelled" as const } }
        : entry,
    );
    expect(storeFigures(entries, 0, NOW)).toEqual({
      revenue: 510, orders: 5, units: 6, averageOrderValue: 102,
    });
  });

  it("returned is excluded", () => {
    const entries = tt.map((entry) =>
      entry.order.number === "A-10009"
        ? { ...entry, shipment: { ...entry.shipment, status: "returned" as const } }
        : entry,
    );
    expect(storeFigures(entries, 0, NOW)).toEqual({
      revenue: 369, orders: 5, units: 7, averageOrderValue: 73.8,
    });
    expect(topProducts(entries, 0, NOW).map(({ name }) => name)).not.toContain("Diver watch, steel");
  });

  it("return-requested still counts", () => {
    const entries = tt.map((entry) =>
      entry.order.number === "A-10009"
        ? { ...entry, shipment: { ...entry.shipment, status: "return-requested" as const } }
        : entry,
    );
    expect(storeFigures(entries, 0, NOW)).toMatchObject({ revenue: 558, orders: 6, units: 8 });
  });

  it("empty", () => {
    expect(storeFigures([], 0, NOW)).toEqual({ revenue: 0, orders: 0, units: 0, averageOrderValue: 0 });
  });

  it("revenue includes the store's delivery fee", () => {
    const order = liveOrder(NOW - 1000, [{ deliveryFee: 5 }]);
    const entries = [{ order, shipment: order.shipments[0] }];
    expect(storeFigures(entries, 0, NOW)).toEqual({
      revenue: 29, orders: 1, units: 1, averageOrderValue: 29,
    });
  });

  it("revenue includes the delivery fee", () => {
    const order = liveOrder(NOW - 1000, [
      {
        storeId: "store-carry-co",
        deliveryFee: 5,
        lines: [{ itemId: "item-cc-canvas-tote", name: "Canvas tote", price: 29, quantity: 1 }],
      },
    ]);
    const entries = [{ order, shipment: order.shipments[0] }];
    expect(storeFigures(entries, 0, NOW).revenue).toBe(34);
  });

  it("counts an order placed on either edge of the range", () => {
    const order = liveOrder(NOW - 1000);
    const entries = [{ order, shipment: order.shipments[0] }];
    expect(storeFigures(entries, NOW - 1000, NOW - 1000).orders).toBe(1);
    expect(storeFigures(entries, NOW - 999, NOW).orders).toBe(0);
  });
});

describe("periodRange", () => {
  const now = new Date(2026, 10, 13, 15, 30).getTime();

  it("today starts at local midnight", () => {
    expect(periodRange("today", now)).toEqual({ from: new Date(2026, 10, 13).getTime(), to: now });
  });

  it("7 and 30 days count back from now; all time starts at 0", () => {
    expect(periodRange("7d", now)).toEqual({ from: now - 7 * DAY_MS, to: now });
    expect(periodRange("30d", now)).toEqual({ from: now - 30 * DAY_MS, to: now });
    expect(periodRange("all", now)).toEqual({ from: 0, to: now });
  });

  it("the periods in order, and the address picks one (7 days by default)", () => {
    expect(PERIODS.map(({ label }) => label)).toEqual(["Today", "7 days", "30 days", "All time"]);
    expect(parsePeriod(new URLSearchParams("period=all"))).toBe("all");
    expect(parsePeriod(new URLSearchParams("period=today"))).toBe("today");
    expect(parsePeriod(new URLSearchParams(""))).toBe("7d");
    expect(parsePeriod(new URLSearchParams("period=year"))).toBe("7d");
  });
});

describe("topProducts", () => {
  it("by units, then revenue, then name", () => {
    const top = topProducts(tt, 0, NOW);
    expect(top).toHaveLength(5);
    expect(top.slice(0, 3).map(({ name }) => name)).toEqual([
      "Kids' digital watch",
      "Leather watch strap, 20 mm",
      "Diver watch, steel",
    ]);
    expect(top.slice(0, 3).map(({ units }) => units)).toEqual([2, 2, 1]);
    expect(top[0]).toMatchObject({ itemId: "item-tt-kids-digital-watch", revenue: 48 });
    expect(top[0].image).toBe(ttItems.find(({ id }) => id === "item-tt-kids-digital-watch")!.image);
  });

  it("keeps to the period and the limit, and leaves out cancelled shipments", () => {
    expect(topProducts(tt, NOW - DAY_MS, NOW).map(({ name }) => name)).toEqual([
      "Kids' digital watch",
      "Smart watch",
    ]);
    expect(topProducts(tt, 0, NOW, 2)).toHaveLength(2);
    const cancelled = tt.map((entry) => ({
      ...entry,
      shipment: { ...entry.shipment, status: "cancelled" as const },
    }));
    expect(topProducts(cancelled, 0, NOW)).toEqual([]);
  });
});

describe("storeTodo", () => {
  it("counts what's waiting and the stock to watch", () => {
    expect(storeTodo(tt, ttItems, 3, NOW)).toEqual({
      toPack: 2, toShip: 0, late: 2, lowStock: 2, soldOut: 1, returns: 0,
    });
  });

  it("a 30 s old non-seed placed order adds to To pack only", () => {
    const order = liveOrder(NOW - 30_000);
    const entries = [{ order, shipment: order.shipments[0] }, ...tt];
    expect(storeTodo(entries, ttItems, 3, NOW)).toEqual({
      toPack: 3, toShip: 0, late: 2, lowStock: 2, soldOut: 1, returns: 0,
    });
  });

  it("counts the return requests", () => {
    const entries = tt.map((entry) =>
      entry.order.number === "A-10008"
        ? { ...entry, shipment: { ...entry.shipment, status: "return-requested" as const } }
        : entry,
    );
    expect(storeTodo(entries, ttItems, 3, NOW).returns).toBe(1);
  });

  it("an archived sold-out item doesn't count", () => {
    const items: Item[] = ttItems.map((item) =>
      item.id === "item-tt-chronograph-leather-strap" ? { ...item, status: "archived" } : item,
    );
    expect(storeTodo(tt, items, 3, NOW)).toMatchObject({ lowStock: 2, soldOut: 0 });
  });
});
