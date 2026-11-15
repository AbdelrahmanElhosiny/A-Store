import { formatDateTime } from "../utils/formatWhen";
import { firstDeliveredAt } from "./returns";
import { OrderStatus, effectiveStatus } from "./shipmentStatus";
import { Order, Shipment, ShipmentStatus } from "./types";

// How the buyer's order pages word an order and its shipments. Pure: the
// page passes `now`, so a parcel reads as delivered once its deliverAt passes.

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Placed",
  "in-progress": "Being packed",
  "partly-shipped": "Partly shipped",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// the status line on each shipment's card
export const TRACK_STEPS: {
  status: "placed" | "packed" | "shipped" | "delivered";
  label: string;
}[] = [
  { status: "placed", label: "Placed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

// The step reached. A return comes after delivery, so it stays on the last
// step; a cancelled shipment has no step (-1: the line is hidden).
export const trackStepIndex = (status: ShipmentStatus): number => {
  if (status === "cancelled") return -1;
  if (status === "return-requested" || status === "returned") return 3;
  return TRACK_STEPS.findIndex((step) => step.status === status);
};

// "Nile Express · NE482915063", once the parcel has left the store
const tracking = (s: Shipment) =>
  s.carrier && s.trackingNo ? `${s.carrier} · ${s.trackingNo}` : null;

const lastEvent = (s: Shipment) => s.history[s.history.length - 1];

export const shipmentText = (
  s: Shipment,
  storeName: string,
  now: number,
): { headline: string; detail: string | null } => {
  switch (effectiveStatus(s, now)) {
    case "placed":
      return { headline: "Order placed, waiting for the store", detail: null };
    case "packed":
      return { headline: `Being packed by ${storeName}`, detail: null };
    case "shipped":
      return { headline: "On its way", detail: tracking(s) };
    case "delivered": {
      // the first delivery: a declined return doesn't move it
      const at = firstDeliveredAt(s, now);
      const declined = s.returnRequest?.declinedAt !== undefined;
      return {
        headline: at === null ? "Delivered" : `Delivered ${formatDateTime(at)}`,
        detail: declined ? `Return declined: ${s.returnRequest?.declineNote ?? ""}` : tracking(s),
      };
    }
    case "cancelled":
      return {
        headline: "Cancelled",
        detail: lastEvent(s)?.by === "buyer" ? "You cancelled these items" : null,
      };
    case "return-requested":
      return { headline: "Return requested", detail: `Waiting for ${storeName} to approve it` };
    case "returned": {
      const at = lastEvent(s)?.at;
      return { headline: "Returned", detail: at === undefined ? null : `Return approved ${formatDateTime(at)}` };
    }
  }
};

// A parcel is on a timer: the page's clock only needs to tick until then.
export const hasPendingDelivery = (orders: Order[], now: number): boolean =>
  orders.some(({ shipments }) =>
    shipments.some(
      (s) => s.status === "shipped" && s.deliverAt !== undefined && s.deliverAt > now,
    ),
  );

// What the buyer pays: cancelled shipments are left out. A returned one
// stays (unlike the seller's countsAsSale): the order shows what was paid.
export const orderTotals = (o: Order) => {
  const live = o.shipments.filter(({ status }) => status !== "cancelled");
  const lines = live.flatMap(({ lines }) => lines);
  const units = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const itemsTotal = lines.reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  const delivery = live.reduce((sum, { deliveryFee }) => sum + deliveryFee, 0);
  return { units, itemsTotal, delivery, total: itemsTotal + delivery };
};
