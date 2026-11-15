import { ROUTES } from "../constant/routes";
import { effectiveHistory } from "./fulfilment";
import { Account, Order, Shipment, StatusEvent, Store } from "./types";

// The bell's list, worked out from the order history every time (never
// stored), so a parcel the clock delivers shows once it lands. Pure: the
// caller passes `now`.

export type NotificationKind =
  | "shipped"
  | "delivered"
  | "return-approved"
  | "return-declined"
  | "new-order"
  | "return-requested"
  | "buyer-cancelled"
  | "store-cancelled";

export interface AppNotification {
  id: string; // `${shipment.id}:${kind}:${at}`
  kind: NotificationKind;
  at: number;
  text: string;
  href: string;
  isUnread: boolean;
}

export const NOTIFICATIONS_MAX = 20;

// What the buyer hears about: the moves the store or the clock made. A
// "delivered" right after "return-requested" is the seller's decline.
const buyerKind = (event: StatusEvent, previous?: StatusEvent): NotificationKind | null => {
  if (event.status === "shipped") return "shipped";
  if (event.status === "returned") return "return-approved";
  if (event.status === "cancelled") return event.by === "buyer" ? null : "store-cancelled";
  if (event.status !== "delivered") return null;
  return previous?.status === "return-requested" ? "return-declined" : "delivered";
};

// What the seller hears about: the buyer's moves on their store's shipments
const sellerKind = (event: StatusEvent, index: number): NotificationKind | null => {
  if (index === 0) return "new-order";
  if (event.status === "return-requested") return "return-requested";
  if (event.status === "cancelled" && event.by === "buyer") return "buyer-cancelled";
  return null;
};

const linesText = ({ lines }: Shipment) =>
  lines.length > 1 ? `${lines[0].name} and ${lines.length - 1} more` : lines[0]?.name ?? "";

// Sellers see the order number only: no buyer or item names
const textOf = (kind: NotificationKind, order: Order, shipment: Shipment, store: string): string => {
  const first = linesText(shipment);
  switch (kind) {
    case "shipped": return `Your ${first} shipped`;
    case "delivered": return `Your ${first} was delivered`;
    case "return-approved": return `${store} approved your return of ${first}`;
    case "return-declined": return `${store} declined your return of ${first}`;
    case "store-cancelled": return `${store} cancelled ${first}`;
    case "new-order": return `New order ${order.number}`;
    case "return-requested": return `Return requested on ${order.number}`;
    case "buyer-cancelled": return `${order.number} was cancelled by the buyer`;
  }
};

// newest first, ties by id; the newest NOTIFICATIONS_MAX
export const notificationsFor = (
  account: Account,
  orders: Order[],
  stores: Store[],
  now: number,
): AppNotification[] => {
  const storeNames = new Map(stores.map(({ id, name }) => [id, name]));
  const list: AppNotification[] = [];
  orders.forEach((order) => {
    if (account.role === "buyer" && order.buyerId !== account.id) return;
    const href = account.role === "buyer" ? ROUTES.accountOrder(order.id) : ROUTES.sellerOrder(order.id);
    order.shipments.forEach((shipment) => {
      if (account.role === "seller" && shipment.storeId !== account.storeId) return;
      const history = effectiveHistory(shipment, now);
      history.forEach((event, index) => {
        const kind = account.role === "buyer" ? buyerKind(event, history[index - 1]) : sellerKind(event, index);
        if (!kind) return;
        list.push({
          id: `${shipment.id}:${kind}:${event.at}`,
          kind,
          at: event.at,
          text: textOf(kind, order, shipment, storeNames.get(shipment.storeId) ?? ""),
          href,
          isUnread: event.at > account.notificationsSeenAt,
        });
      });
    });
  });
  return list
    .sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, NOTIFICATIONS_MAX);
};

export const unreadCount = (list: AppNotification[]): number =>
  list.filter(({ isUnread }) => isUnread).length;
