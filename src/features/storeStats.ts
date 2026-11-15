import { stockLevel } from "./products";
import { countUnitsSold } from "./selectors";
import { StoreShipment, shipmentTotal, toSellerOrderRows } from "./sellerOrders";
import { countsAsSale } from "./shipmentStatus";
import { Item } from "./types";

// The seller dashboard's numbers: what needs doing, and the store's sales
// over a period. Pure, so the page passes `now`. The money rule is
// shipmentTotal's (lines plus this store's delivery fee); units sold use
// countUnitsSold's rule; a cancelled or returned shipment counts for
// neither (countsAsSale).

export const DAY_MS = 86_400_000;

export type Period = "today" | "7d" | "30d" | "all";

export const PERIODS: { id: Period; label: "Today" | "7 days" | "30 days" | "All time" }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "all", label: "All time" },
];

export const DEFAULT_PERIOD: Period = "7d";

// ?period=…; missing or unknown is 7 days
export const parsePeriod = (params: URLSearchParams): Period => {
  const value = params.get("period");
  return PERIODS.some(({ id }) => id === value) ? (value as Period) : DEFAULT_PERIOD;
};

// Today starts at the visitor's midnight; 7 and 30 days count back from now.
export const periodRange = (period: Period, now: number): { from: number; to: number } => {
  switch (period) {
    case "today": {
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      return { from: midnight.getTime(), to: now };
    }
    case "7d":
      return { from: now - 7 * DAY_MS, to: now };
    case "30d":
      return { from: now - 30 * DAY_MS, to: now };
    case "all":
      return { from: 0, to: now };
  }
};

// placed in the range (both ends count), and still a sale
const sold = (entries: StoreShipment[], from: number, to: number) =>
  entries.filter(
    ({ order, shipment }) =>
      countsAsSale(shipment.status) && order.placedAt >= from && order.placedAt <= to,
  );

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export interface StoreFigures {
  revenue: number;
  orders: number;
  units: number;
  averageOrderValue: number;
}

export const storeFigures = (entries: StoreShipment[], from: number, to: number): StoreFigures => {
  const counted = sold(entries, from, to);
  const revenue = sum(counted.map(({ shipment }) => shipmentTotal(shipment)));
  const orders = counted.length;
  return {
    revenue,
    orders,
    units: sum(Object.values(countUnitsSold(counted.map(({ shipment }) => shipment)))),
    averageOrderValue: orders === 0 ? 0 : revenue / orders,
  };
};

export interface TopProduct {
  itemId: string;
  name: string;
  image?: string;
  units: number;
  revenue: number; // at the prices paid, without delivery
}

// Most units first, then most revenue, then by name. The name and picture
// are the newest order's, as the buyer saw them.
export const topProducts = (
  entries: StoreShipment[],
  from: number,
  to: number,
  limit = 5,
): TopProduct[] => {
  const counted = sold(entries, from, to);
  const units = countUnitsSold(counted.map(({ shipment }) => shipment));
  const products = new Map<string, TopProduct>();
  const seenAt = new Map<string, number>(); // the newest order with the item
  counted.forEach(({ order, shipment }) =>
    shipment.lines.forEach(({ itemId, name, image, price, quantity }) => {
      const product = products.get(itemId) ?? { itemId, name, image, units: units[itemId] ?? 0, revenue: 0 };
      product.revenue += price * quantity;
      if (order.placedAt > (seenAt.get(itemId) ?? -Infinity)) {
        Object.assign(product, { name, image });
        seenAt.set(itemId, order.placedAt);
      }
      products.set(itemId, product);
    }),
  );
  return [...products.values()]
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue || a.name.localeCompare(b.name))
    .slice(0, limit);
};

export interface StoreTodo {
  toPack: number;
  toShip: number;
  late: number;
  lowStock: number;
  soldOut: number;
  returns: number; // return requests waiting for an answer
}

// The same counts the lists show: the orders page's To pack, To ship and
// Late, the return requests, and the active products low on stock or sold
// out.
export const storeTodo = (
  entries: StoreShipment[],
  items: Item[],
  lowStockAt: number,
  now: number,
): StoreTodo => {
  const rows = toSellerOrderRows(entries, now);
  const stock = items
    .filter(({ status }) => status === "active")
    .map(({ stockNum }) => stockLevel(stockNum, lowStockAt));
  return {
    toPack: rows.filter(({ status }) => status === "placed").length,
    toShip: rows.filter(({ status }) => status === "packed").length,
    late: rows.filter(({ isLate }) => isLate).length,
    lowStock: stock.filter((level) => level === "low").length,
    soldOut: stock.filter((level) => level === "out").length,
    returns: rows.filter(({ status }) => status === "return-requested").length,
  };
};
