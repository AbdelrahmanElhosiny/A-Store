import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import type { StoreShipment } from "../sellerOrders";
import { SALES_CHART_CAPTION, dayKey, revenueByDay, salesChartRange } from "../salesChart";
import { DAY_MS, periodRange, storeFigures } from "../storeStats";
import { Order, ShipmentStatus } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const seed = buildSeed(NOW);

const entriesOf = (orders: Order[], storeId: string): StoreShipment[] =>
  [...orders]
    .sort((a, b) => b.placedAt - a.placedAt)
    .flatMap((order) =>
      order.shipments.filter((shipment) => shipment.storeId === storeId).map((shipment) => ({ order, shipment })),
    );
const tt = entriesOf(seed.orders, "store-tick-tock");
const hl = entriesOf(seed.orders, "store-hearth-lane");

const nonZero = (days: { day: string; revenue: number }[]) =>
  Object.fromEntries(days.filter(({ revenue }) => revenue > 0).map(({ day, revenue }) => [day, revenue]));
const total = (days: { revenue: number }[]) => days.reduce((sum, { revenue }) => sum + revenue, 0);
const withStatus = (number: string, status: ShipmentStatus): StoreShipment[] =>
  tt.map((entry) =>
    entry.order.number === number ? { ...entry, shipment: { ...entry.shipment, status } } : entry,
  );

describe("revenueByDay", () => {
  it("7 days of Tick & Tock", () => {
    const days = revenueByDay(tt, NOW - 7 * DAY_MS, NOW, "UTC");
    expect(days).toHaveLength(8);
    expect(days[0].day).toBe("2026-11-06");
    expect(days[7].day).toBe("2026-11-13");
    expect(days.map(({ revenue }) => revenue)).toEqual([0, 0, 0, 38, 189, 0, 0, 177]);
    expect(days.map(({ orders }) => orders)).toEqual([0, 0, 0, 1, 1, 0, 0, 2]);
    expect(days[0].label).toBe("Nov 6");
  });

  it("30 days", () => {
    const days = revenueByDay(tt, NOW - 30 * DAY_MS, NOW, "UTC");
    expect(days).toHaveLength(31);
    expect(nonZero(days)).toEqual({
      "2026-10-19": 95, "2026-11-01": 59, "2026-11-09": 38, "2026-11-10": 189, "2026-11-13": 177,
    });
  });

  it("all time starts at the first order's day", () => {
    const range = salesChartRange("all", NOW, tt)!;
    const first = tt.find(({ order }) => order.number === "A-10001")!;
    expect(range.from).toBe(first.order.placedAt);
    const days = revenueByDay(tt, range.from, range.to, "UTC");
    expect(days).toHaveLength(26);
    expect(days[0]).toMatchObject({ day: "2026-10-19", revenue: 95 });
  });

  it("today has no chart", () => {
    expect(salesChartRange("today", NOW, tt)).toBeNull();
  });

  it("all time without orders falls back to 7 days", () => {
    expect(salesChartRange("all", NOW, [])).toEqual(periodRange("7d", NOW));
  });

  it("bars add up to the Revenue tile", () => {
    const sums = (["7d", "30d", "all"] as const).map((period) => {
      const { from, to } = salesChartRange(period, NOW, tt)!;
      const bars = total(revenueByDay(tt, from, to, "UTC"));
      expect(bars).toBe(storeFigures(tt, from, NOW).revenue);
      return bars;
    });
    expect(sums).toEqual([404, 558, 558]);
  });

  it("cancelled and returned are left out", () => {
    const cancelled = revenueByDay(withStatus("A-10013", "cancelled"), NOW - 7 * DAY_MS, NOW, "UTC");
    expect(cancelled.find(({ day }) => day === "2026-11-13")!.revenue).toBe(129);
    const returned = revenueByDay(withStatus("A-10009", "returned"), NOW - 7 * DAY_MS, NOW, "UTC");
    expect(returned.find(({ day }) => day === "2026-11-10")!.revenue).toBe(0);
  });

  it("the time zone decides the day", () => {
    const at = Date.UTC(2026, 10, 12, 23, 30);
    const one = [{ ...tt[0], order: { ...tt[0].order, placedAt: at } }];
    expect(dayKey(at, "UTC")).toBe("2026-11-12");
    expect(dayKey(at, "Africa/Cairo")).toBe("2026-11-13");
    const inZone = (tz: string) => nonZero(revenueByDay(one, at, at, tz));
    expect(Object.keys(inZone("UTC"))).toEqual(["2026-11-12"]);
    expect(Object.keys(inZone("Africa/Cairo"))).toEqual(["2026-11-13"]);
  });

  it("steps whole days across a DST change", () => {
    // US clocks went back on 2026-11-01: the 25-hour day appears once
    const days = revenueByDay([], Date.UTC(2026, 10, 1, 12), Date.UTC(2026, 10, 3, 12), "America/New_York");
    expect(days.map(({ day }) => day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
  });

  it("Hearth Lane", () => {
    const { from, to } = salesChartRange("all", NOW, hl)!;
    expect(nonZero(revenueByDay(hl, from, to, "UTC"))).toEqual({
      "2026-10-22": 56, "2026-11-04": 83, "2026-11-11": 42, "2026-11-12": 36,
    });
  });
});

describe("SALES_CHART_CAPTION", () => {
  it("names the range", () => {
    expect(SALES_CHART_CAPTION).toEqual({
      "7d": "Revenue per day, last 7 days",
      "30d": "Revenue per day, last 30 days",
      all: "Revenue per day, all time",
    });
  });
});
