import { formatDateTime } from "../utils/formatWhen";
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

// When it arrived: deliverAt if the clock delivered it, else the last
// "delivered" event (seed and seller-marked deliveries).
const deliveredAt = (s: Shipment): number | null => {
  if (s.status === "shipped" && s.deliverAt !== undefined) return s.deliverAt;
  const events = s.history.filter(({ status }) => status === "delivered");
  return events.length > 0 ? events[events.length - 1].at : null;
};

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
      const at = deliveredAt(s);
      return {
        headline: at === null ? "Delivered" : `Delivered ${formatDateTime(at)}`,
        detail: tracking(s),
      };
    }
    case "cancelled":
      return { headline: "Cancelled", detail: null };
    case "return-requested":
      return { headline: "Return requested", detail: null };
    case "returned":
      return { headline: "Returned", detail: null };
  }
};

// A parcel is on a timer: the page's clock only needs to tick until then.
export const hasPendingDelivery = (orders: Order[], now: number): boolean =>
  orders.some(({ shipments }) =>
    shipments.some(
      (s) => s.status === "shipped" && s.deliverAt !== undefined && s.deliverAt > now,
    ),
  );

// What the buyer pays: cancelled shipments are left out.
export const orderTotals = (o: Order) => {
  const live = o.shipments.filter(({ status }) => status !== "cancelled");
  const lines = live.flatMap(({ lines }) => lines);
  const units = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const itemsTotal = lines.reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  const delivery = live.reduce((sum, { deliveryFee }) => sum + deliveryFee, 0);
  return { units, itemsTotal, delivery, total: itemsTotal + delivery };
};
