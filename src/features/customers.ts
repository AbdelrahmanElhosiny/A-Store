import { StoreShipment, isLate, shipmentTotal, shipmentUnits } from "./sellerOrders";
import { effectiveStatus } from "./shipmentStatus";
import { storeFigures, topProducts } from "./storeStats";
import { Address, OrderLine, ShipmentStatus } from "./types";

// A store's customers, built only from what came with orders to this store:
// the name, ship-to address and phone on those orders, and this store's
// part of each. Never the buyer's account (other addresses, payment
// methods) or their orders with other stores. Input is this store's
// entries (useStoreShipments); each value is copied field by field, so no
// order, account or payment object travels on. The money and unit rules
// are storeStats' (lines plus delivery fee; a cancelled or returned
// shipment counts for neither, by countsAsSale).

export type ShipToSnapshot = Pick<Address, "name" | "line1" | "line2" | "city" | "zipCode" | "phoneNum">;

export interface CustomerRow {
  buyerId: string;
  name: string;
  city: string;
  orders: number;
  units: number;
  totalSpent: number;
  firstOrderAt: number;
  lastOrderAt: number;
}

export interface CustomerOrder {
  orderId: string;
  number: string;
  placedAt: number;
  status: ShipmentStatus;
  isLate: boolean; // the orders page's rule
  units: number;
  total: number;
  lines: OrderLine[];
  shipTo: ShipToSnapshot;
}

export interface CustomerProfile extends CustomerRow {
  contact: ShipToSnapshot;
  orderHistory: CustomerOrder[]; // newest first
  topItems: { itemId: string; name: string; image?: string; units: number }[]; // top 3, cancelled and returned excluded
}

export type CustomerSort = "spent" | "recent";

export const CUSTOMER_SORTS: { id: CustomerSort; label: string }[] = [
  { id: "spent", label: "Total spent" },
  { id: "recent", label: "Last order" },
];

// ?sort=recent; missing or unknown is by spend
export const parseCustomerSort = (params: URLSearchParams): CustomerSort =>
  params.get("sort") === "recent" ? "recent" : "spent";

const snapshot = ({ name, line1, line2, city, zipCode, phoneNum }: Address): ShipToSnapshot => ({
  name,
  line1,
  ...(line2 ? { line2 } : {}),
  city,
  zipCode,
  phoneNum,
});

const newestFirst = (entries: StoreShipment[]) =>
  [...entries].sort((a, b) => b.order.placedAt - a.order.placedAt);

// one buyer's entries, newest first (at least one)
const toRow = (buyerId: string, entries: StoreShipment[]): CustomerRow => {
  const newest = entries[0].order;
  const { revenue, orders, units } = storeFigures(entries, -Infinity, Infinity);
  return {
    buyerId,
    name: newest.shipTo.name || "Guest",
    city: newest.shipTo.city,
    orders,
    units,
    totalSpent: revenue,
    firstOrderAt: entries[entries.length - 1].order.placedAt,
    lastOrderAt: newest.placedAt,
  };
};

const byBuyer = (entries: StoreShipment[]): Map<string, StoreShipment[]> => {
  const groups = new Map<string, StoreShipment[]>();
  newestFirst(entries).forEach((entry) => {
    const group = groups.get(entry.order.buyerId) ?? [];
    group.push(entry);
    groups.set(entry.order.buyerId, group);
  });
  return groups;
};

const byName = (a: CustomerRow, b: CustomerRow) => a.name.localeCompare(b.name);

// a new array; ties go by name
export const sortCustomers = (rows: CustomerRow[], sort: CustomerSort): CustomerRow[] =>
  [...rows].sort((a, b) =>
    sort === "recent"
      ? b.lastOrderAt - a.lastOrderAt || byName(a, b)
      : b.totalSpent - a.totalSpent || byName(a, b),
  );

// sorted by spend
export const customersForStore = (entries: StoreShipment[]): CustomerRow[] =>
  sortCustomers(
    [...byBuyer(entries)].map(([buyerId, group]) => toRow(buyerId, group)),
    "spent",
  );

// null when the buyer has no order with this store
export const customerProfile = (
  entries: StoreShipment[],
  buyerId: string,
  now: number,
): CustomerProfile | null => {
  const own = byBuyer(entries).get(buyerId);
  if (!own) return null;
  return {
    ...toRow(buyerId, own),
    contact: snapshot(own[0].order.shipTo),
    orderHistory: own.map((entry) => {
      const { order, shipment } = entry;
      return {
        orderId: order.id,
        number: order.number,
        placedAt: order.placedAt,
        status: effectiveStatus(shipment, now),
        isLate: isLate(entry, now),
        units: shipmentUnits(shipment),
        total: shipmentTotal(shipment),
        lines: shipment.lines.map((line) => ({ ...line })),
        shipTo: snapshot(order.shipTo),
      };
    }),
    topItems: topProducts(own, -Infinity, Infinity, 3).map(({ itemId, name, image, units }) => ({
      itemId,
      name,
      ...(image ? { image } : {}),
      units,
    })),
  };
};
