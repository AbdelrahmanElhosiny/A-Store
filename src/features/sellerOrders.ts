import { ROUTES } from "../constant/routes";
import { LATE_AFTER_MS, effectiveStatus } from "./shipmentStatus";
import { Order, Shipment, ShipmentStatus } from "./types";

// The seller's orders list: one row per shipment of their store. Pure, so
// the page passes `now` and a shipped parcel reads as delivered once due.
// A row reads only the order's id, number, buyer, date and ship-to name.

export type OrdersTab =
  | "to-pack"
  | "to-ship"
  | "shipped"
  | "delivered"
  | "returns"
  | "cancelled"
  | "all";

export const ORDER_TABS: { id: OrdersTab; label: string; statuses: ShipmentStatus[] | null }[] = [
  { id: "to-pack", label: "To pack", statuses: ["placed"] },
  { id: "to-ship", label: "To ship", statuses: ["packed"] },
  { id: "shipped", label: "Shipped", statuses: ["shipped"] },
  // a shipment counts in one tab only: a return moves it out of Delivered
  { id: "delivered", label: "Delivered", statuses: ["delivered"] },
  { id: "returns", label: "Returns", statuses: ["return-requested", "returned"] },
  { id: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { id: "all", label: "All", statuses: null },
];

// how the seller centre names a shipment's status: what's left to do
export const SELLER_STATUS_LABEL: Record<ShipmentStatus, string> = {
  placed: "To pack",
  packed: "To ship",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  "return-requested": "Return requested",
  returned: "Returned",
};

// how the status history names each step: what happened
export const SELLER_EVENT_LABEL: Record<ShipmentStatus, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  "return-requested": "Return requested",
  returned: "Returned",
};

export type StoreShipment = { order: Order; shipment: Shipment };

export interface SellerOrderRow {
  orderId: string;
  shipmentId: string;
  number: string;
  buyerId: string;
  buyerName: string;
  placedAt: number;
  units: number;
  total: number;
  status: ShipmentStatus;
  isLate: boolean;
}

// What this store's part of the order comes to. The one money rule in the
// seller centre: lines at the price paid, plus this store's delivery fee.
export const shipmentTotal = (s: Shipment): number =>
  s.lines.reduce((sum, { price, quantity }) => sum + price * quantity, 0) + s.deliveryFee;

export const shipmentUnits = (s: Shipment): number =>
  s.lines.reduce((sum, { quantity }) => sum + quantity, 0);

// still waiting for the seller (placed or packed) a minute after it was placed
export const isLate = ({ order, shipment }: StoreShipment, now: number): boolean => {
  const status = effectiveStatus(shipment, now);
  return (status === "placed" || status === "packed") && now - order.placedAt > LATE_AFTER_MS;
};

// in the order given
export const toSellerOrderRows = (entries: StoreShipment[], now: number): SellerOrderRow[] =>
  entries.map((entry) => {
    const { order, shipment } = entry;
    return {
      orderId: order.id,
      shipmentId: shipment.id,
      number: order.number,
      buyerId: order.buyerId,
      buyerName: order.shipTo.name || "Guest",
      placedAt: order.placedAt,
      units: shipmentUnits(shipment),
      total: shipmentTotal(shipment),
      status: effectiveStatus(shipment, now),
      isLate: isLate(entry, now),
    };
  });

// -----------------
// The list's query string: ?tab=…&q=…&late=1
// -----------------
export interface OrdersQuery {
  tab: OrdersTab;
  q: string;
  late: boolean;
}

// A search lands on All (the header's search sends only ?q=), else To pack.
const defaultTab = (q: string): OrdersTab => (q ? "all" : "to-pack");

const isTab = (value: string | null): value is OrdersTab =>
  ORDER_TABS.some(({ id }) => id === value);

export const parseOrdersQuery = (params: URLSearchParams): OrdersQuery => {
  const q = (params.get("q") ?? "").trim();
  const tab = params.get("tab");
  return { tab: isTab(tab) ? tab : defaultTab(q), q, late: params.get("late") === "1" };
};

const matchesSearch = (row: SellerOrderRow, q: string) => {
  const needle = q.trim().toLowerCase();
  return (
    !needle ||
    row.number.toLowerCase().includes(needle) ||
    row.buyerName.toLowerCase().includes(needle)
  );
};

const inTab = (row: SellerOrderRow, tab: OrdersTab) => {
  const statuses = ORDER_TABS.find(({ id }) => id === tab)?.statuses ?? null;
  return statuses === null || statuses.includes(row.status);
};

// search and late first: the tab counts are counted after them
const searched = (rows: SellerOrderRow[], q: string, late: boolean) =>
  rows.filter((row) => matchesSearch(row, q) && (!late || row.isLate));

export const filterOrderRows = (rows: SellerOrderRow[], query: OrdersQuery): SellerOrderRow[] =>
  searched(rows, query.q, query.late).filter((row) => inTab(row, query.tab));

export const countByTab = (
  rows: SellerOrderRow[],
  q: string,
  late: boolean,
): Record<OrdersTab, number> => {
  const matching = searched(rows, q, late);
  return Object.fromEntries(
    ORDER_TABS.map(({ id }) => [id, matching.filter((row) => inTab(row, id)).length]),
  ) as Record<OrdersTab, number>;
};

// The list's link. What parseOrdersQuery would assume anyway is left out,
// so a plain search reads "?q=…" like the header's. keepTab writes the tab
// even then: one the seller picked stays when a search would pick another.
export const sellerOrdersLink = (
  query: Partial<OrdersQuery> = {},
  { keepTab = false }: { keepTab?: boolean } = {},
): string => {
  const q = (query.q ?? "").trim();
  const params = new URLSearchParams();
  if (query.tab && (keepTab || query.tab !== defaultTab(q))) params.set("tab", query.tab);
  if (q) params.set("q", q);
  if (query.late) params.set("late", "1");
  const search = params.toString();
  return search ? `${ROUTES.sellerOrders}?${search}` : ROUTES.sellerOrders;
};
