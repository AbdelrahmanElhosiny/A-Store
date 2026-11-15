import { AUTO_SHIP_STEP_MS, DELIVER_AFTER_MS, effectiveStatus } from "./shipmentStatus";
import { Order, Shipment, StatusEvent, Store } from "./types";

// How a shipment gets from the store to the buyer: carriers, tracking
// numbers, the history as read now, and Auto-ship (demo). Pure: the caller
// passes the time and, for tracking numbers, the randomness.

export const CARRIERS = [
  { name: "Nile Express", prefix: "NE" },
  { name: "Delta Post", prefix: "DP" },
] as const;
export type CarrierName = (typeof CARRIERS)[number]["name"];

export const carrierPrefix = (carrier: CarrierName): string =>
  CARRIERS.find(({ name }) => name === carrier)!.prefix;

// "NE" + 9 digits, e.g. "NE482915063"
export const generateTrackingNo = (
  carrier: CarrierName,
  random: () => number = Math.random,
): string =>
  carrierPrefix(carrier) + String(Math.floor(random() * 1e9)).padStart(9, "0");

// The history as it reads now: a parcel the clock delivered gets its
// "delivered" event at deliverAt (the stored status stays "shipped").
export const effectiveHistory = (s: Shipment, now: number): StatusEvent[] =>
  s.status === "shipped" && s.deliverAt !== undefined && effectiveStatus(s, now) === "delivered"
    ? [...s.history, { status: "delivered", at: s.deliverAt }]
    : s.history;

// One Auto-ship move: the steps that fell due, each at the time it did
export interface AutoShipChange {
  orderId: string;
  shipmentId: string;
  from: "placed" | "packed"; // applies only while the shipment is still here
  events: StatusEvent[];
  carrier?: CarrierName;
  trackingNo?: string;
  deliverAt?: number;
}

// Auto-ship (demo): a store with the switch on moves orders placed during
// the visit one step every AUTO_SHIP_STEP_MS, counted from the last event.
// Never seed orders (the To pack tab keeps its waiting orders) and never the
// store whose seller is signed in (they ship by hand). A tab that was closed
// catches up: every step that fell due is backfilled at its own time.
export const autoShipStep = (
  orders: Order[],
  stores: Store[],
  sellerStoreId: string | null,
  now: number,
  random: () => number = Math.random,
): AutoShipChange[] => {
  const autoStores = new Set(
    stores.filter(({ id, autoShip }) => autoShip && id !== sellerStoreId).map(({ id }) => id),
  );
  const changes: AutoShipChange[] = [];
  orders
    .filter(({ isSeed }) => !isSeed)
    .forEach((order) =>
      order.shipments.forEach((shipment) => {
        const from = shipment.status;
        if (!autoStores.has(shipment.storeId) || (from !== "placed" && from !== "packed")) return;
        let status: Shipment["status"] = from;
        let last = shipment.history[shipment.history.length - 1]?.at ?? order.placedAt;
        const events: StatusEvent[] = [];
        while ((status === "placed" || status === "packed") && last + AUTO_SHIP_STEP_MS <= now) {
          last += AUTO_SHIP_STEP_MS;
          status = status === "placed" ? "packed" : "shipped";
          events.push({ status, at: last });
        }
        if (events.length === 0) return;
        const change: AutoShipChange = { orderId: order.id, shipmentId: shipment.id, from, events };
        if (status === "shipped") {
          const carrier: CarrierName = random() < 0.5 ? "Nile Express" : "Delta Post";
          change.carrier = carrier;
          change.trackingNo = generateTrackingNo(carrier, random);
          change.deliverAt = last + DELIVER_AFTER_MS;
        }
        changes.push(change);
      }),
    );
  return changes;
};
