import { describe, expect, it } from "vitest";
import {
  OrdersQuery,
  StoreShipment,
  countByTab,
  filterOrderRows,
  isLate,
  parseOrdersQuery,
  sellerOrdersLink,
  toSellerOrderRows,
} from "../sellerOrders";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { selectShipmentsForStore } from "../selectors";
import { liveOrder } from "../../test/sellerState";

const NOW = Date.UTC(2026, 10, 13, 12);
const TT = "store-tick-tock";
const entries: StoreShipment[] = selectShipmentsForStore(
  setupStore(buildSeed(NOW)).getState(),
  TT,
);
const rows = toSellerOrderRows(entries, NOW);
const query = (changes: Partial<OrdersQuery>): OrdersQuery => ({
  tab: "all",
  q: "",
  late: false,
  ...changes,
});
const numbers = (list: { number: string }[]) => list.map(({ number }) => number);
const entryOf = (number: string) => entries.find(({ order }) => order.number === number)!;

describe("seller order rows", () => {
  it("counts per tab", () => {
    expect(countByTab(rows, "", false)).toEqual({
      "to-pack": 2,
      "to-ship": 0,
      shipped: 1,
      delivered: 3,
      returns: 0,
      cancelled: 0,
      all: 6,
    });
  });

  it("a return request moves from Delivered to Returns", () => {
    const fixture = entries.map((entry) =>
      entry.order.number === "A-10008"
        ? { ...entry, shipment: { ...entry.shipment, status: "return-requested" as const } }
        : entry,
    );
    const fixtureRows = toSellerOrderRows(fixture, NOW);
    expect(countByTab(fixtureRows, "", false)).toMatchObject({ delivered: 2, returns: 1, all: 6 });
    expect(numbers(filterOrderRows(fixtureRows, query({ tab: "returns" })))).toEqual(["A-10008"]);
  });

  it("a shipped shipment past deliverAt is Delivered", () => {
    const { order, shipment } = entryOf("A-10009");
    const [row] = toSellerOrderRows([{ order, shipment: { ...shipment, deliverAt: NOW - 1 } }], NOW);
    expect(row.status).toBe("delivered");
  });

  it("rows hold only this store's shipment", () => {
    const row = rows.find(({ number }) => number === "A-10012")!;
    expect(row).toMatchObject({ total: 129, units: 1, buyerName: "Nour", buyerId: "acc-nour" });
  });

  it("search by number or buyer", () => {
    expect(numbers(filterOrderRows(rows, query({ q: "10013" })))).toEqual(["A-10013"]);
    expect(numbers(filterOrderRows(rows, query({ q: "NOUR" })))).toEqual(["A-10012", "A-10009"]);
  });

  it("late after 60 s", () => {
    const late = rows.filter((row) => row.isLate);
    expect(numbers(late)).toEqual(["A-10013", "A-10012"]);

    const placed = liveOrder(NOW);
    const entry = { order: placed, shipment: placed.shipments[0] };
    expect(isLate(entry, NOW + 60_000)).toBe(false);
    expect(isLate(entry, NOW + 60_001)).toBe(true);

    const packed = { order: placed, shipment: { ...placed.shipments[0], status: "packed" as const } };
    expect(isLate(packed, NOW + 120_000)).toBe(true);
    const shipped = { order: placed, shipment: { ...placed.shipments[0], status: "shipped" as const } };
    expect(isLate(shipped, NOW + 3_600_000)).toBe(false);
  });

  it("filters by tab and late only", () => {
    expect(numbers(filterOrderRows(rows, query({ tab: "to-pack" })))).toEqual(["A-10013", "A-10012"]);
    expect(numbers(filterOrderRows(rows, query({ tab: "delivered" })))).toEqual(["A-10008", "A-10005", "A-10001"]);
    expect(filterOrderRows(rows, query({ late: true }))).toHaveLength(2);
    expect(countByTab(rows, "nour", true)).toMatchObject({ "to-pack": 1, all: 1, shipped: 0 });
  });
});

describe("the orders query", () => {
  const parse = (search: string) => parseOrdersQuery(new URLSearchParams(search));

  it("parseOrdersQuery defaults", () => {
    expect(parse("")).toEqual({ tab: "to-pack", q: "", late: false });
    expect(parse("q=10001").tab).toBe("all");
    expect(parse("tab=zzz").tab).toBe("to-pack");
    expect(parse("tab=to-ship&late=1")).toEqual({ tab: "to-ship", q: "", late: true });
  });

  it("sellerOrdersLink", () => {
    expect(sellerOrdersLink()).toBe("/seller/orders");
    expect(sellerOrdersLink({ tab: "all", late: true })).toBe("/seller/orders?tab=all&late=1");
    expect(sellerOrdersLink({ q: "a b" })).toBe("/seller/orders?q=a+b");
    // the tab a search lands on is All, so another tab is written out
    expect(sellerOrdersLink({ q: "a b", tab: "all" })).toBe("/seller/orders?q=a+b");
    expect(sellerOrdersLink({ q: "nour", tab: "to-pack" })).toBe("/seller/orders?tab=to-pack&q=nour");
    // keepTab: a tab the seller picked is written even when it's the default
    expect(sellerOrdersLink({ tab: "to-pack" }, { keepTab: true })).toBe("/seller/orders?tab=to-pack");
    expect(sellerOrdersLink({ q: "a", tab: "all" }, { keepTab: true })).toBe("/seller/orders?tab=all&q=a");
  });

  it("a link reads back as the same query", () => {
    const back = (link: string) => parse(link.split("?")[1] ?? "");
    const queries: OrdersQuery[] = [
      { tab: "to-pack", q: "", late: false },
      { tab: "to-pack", q: "x", late: true },
      { tab: "all", q: "", late: false },
      { tab: "cancelled", q: "a b", late: false },
    ];
    queries.forEach((q) => expect(back(sellerOrdersLink(q))).toEqual(q));
  });
});
