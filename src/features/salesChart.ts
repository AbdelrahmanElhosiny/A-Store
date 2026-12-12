import { StoreShipment, shipmentTotal } from "./sellerOrders";
import { countsAsSale } from "./shipmentStatus";
import { DAY_MS, Period, periodRange } from "./storeStats";

// Revenue per calendar day for the seller dashboard's chart. The money rule
// is the Revenue tile's (shipmentTotal, and nothing cancelled or returned),
// so for the same range the bars add up to the tile. Pure.

export interface DayRevenue {
  day: string; // "2026-11-13", in the time zone
  label: string; // "Nov 13"
  revenue: number;
  orders: number;
}

export const SALES_CHART_CAPTION: Record<"7d" | "30d" | "all", string> = {
  "7d": "Revenue per day, last 7 days",
  "30d": "Revenue per day, last 30 days",
  all: "Revenue per day, all time",
};

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// one formatter per time zone: building one is slow, and the chart asks per order
const dayFormats = new Map<string, Intl.DateTimeFormat>();

// the calendar day of a moment in a time zone ("en-CA" writes YYYY-MM-DD)
export const dayKey = (at: number, tz: string): string => {
  let format = dayFormats.get(tz);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    dayFormats.set(tz, format);
  }
  return format.format(at);
};

const keyToUtc = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const labelOf = (key: string) =>
  new Date(keyToUtc(key)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// One entry per calendar day from dayKey(from) to dayKey(to), zeros included.
// The days step as UTC dates, so a DST change can't skip or repeat one.
export const revenueByDay = (
  entries: StoreShipment[],
  from: number,
  to: number,
  tz: string = browserZone(),
): DayRevenue[] => {
  const days = new Map<string, DayRevenue>();
  const last = dayKey(to, tz);
  for (let key = dayKey(from, tz), at = keyToUtc(key); key <= last; at += DAY_MS, key = new Date(at).toISOString().slice(0, 10)) {
    days.set(key, { day: key, label: labelOf(key), revenue: 0, orders: 0 });
  }
  entries.forEach(({ order, shipment }) => {
    if (!countsAsSale(shipment.status) || order.placedAt < from || order.placedAt > to) return;
    const bucket = days.get(dayKey(order.placedAt, tz))!;
    bucket.revenue += shipmentTotal(shipment);
    bucket.orders += 1;
  });
  return [...days.values()];
};

// What the chart spans for a dashboard period. Today has no chart; All time
// starts at the store's first order (7 days when there are none).
export const salesChartRange = (
  period: Period,
  now: number,
  entries: StoreShipment[],
): { from: number; to: number } | null => {
  if (period === "today") return null;
  if (period !== "all") return periodRange(period, now);
  if (entries.length === 0) return periodRange("7d", now);
  return { from: entries.reduce((first, { order }) => Math.min(first, order.placedAt), Infinity), to: now };
};
