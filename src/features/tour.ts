import type { RootState } from "../app/store";
import { ROUTES, isSellerPath } from "../constant/routes";
import { countsAsSale, effectiveStatus } from "./shipmentStatus";
import { Order, Shipment, ShipmentStatus } from "./types";

// The guided demo tour: buy from Tick & Tock, ship it as Mona, watch it
// arrive. It only reads what the visitor did: every step is worked out from
// the state, the page and the clock, and the tour never acts for them.

export const TOUR_STORE_ID = "store-tick-tock";
// What takes focus when a tour starts: the panel's heading, or the phone's button.
export const TOUR_PANEL_FOCUS_ID = "tour-panel-focus";
export const TOUR_SELLER_ID = "acc-mona";

export type TourStepId = "buy" | "switch" | "ship" | "back" | "arrive";

export interface TourStep {
  id: TourStepId;
  label: string;
  hint: string;
  link: { to: string; label: string } | null;
  done: boolean;
}

export interface TourProgress {
  steps: TourStep[];
  current: TourStepId | null;
  orderId: string | null;
  orderNumber: string | null;
  isComplete: boolean;
}

// in order; the store home's card lists them before a tour starts
export const TOUR_STEP_LABELS: { id: TourStepId; label: string }[] = [
  { id: "buy", label: "Buy something from Tick & Tock" },
  { id: "switch", label: "Switch to selling as Tick & Tock" },
  { id: "ship", label: "Pack and ship the order" },
  { id: "back", label: "Switch back to shopping" },
  { id: "arrive", label: "Watch it arrive" },
];

const SENT: ShipmentStatus[] = ["shipped", "delivered", "return-requested", "returned"];
const ARRIVED: ShipmentStatus[] = ["delivered", "return-requested", "returned"];

const tourShipment = (order: Order): Shipment | undefined =>
  order.shipments.find(({ storeId, status }) => storeId === TOUR_STORE_ID && countsAsSale(status));

// The newest order since the tour started with a Tick & Tock shipment that
// still counts as a sale. Any buyer's counts.
const findTourOrder = (orders: Order[], startedAt: number) =>
  orders.reduce<{ order: Order; shipment: Shipment } | null>((newest, order) => {
    if (order.placedAt < startedAt) return newest;
    const shipment = tourShipment(order);
    if (!shipment || (newest && newest.order.placedAt > order.placedAt)) return newest;
    return { order, shipment };
  }, null);

// null unless a tour is running. A step is done when its own check passes
// or a later step's does, so a step never comes undone behind the visitor.
export const tourProgress = (
  state: Pick<RootState, "session" | "orders">,
  pathname: string,
  now: number,
): TourProgress | null => {
  const { tour, buyerId, sellerId } = state.session;
  if (tour?.status !== "active") return null;

  const found = findTourOrder(state.orders, tour.startedAt);
  const order = found?.order ?? null;
  const status = found ? effectiveStatus(found.shipment, now) : null;
  const onSellerPage = isSellerPath(pathname);
  const isShipped = status !== null && SENT.includes(status);
  const number = order?.number ?? "the order";

  const own: Record<TourStepId, boolean> = {
    buy: order !== null,
    switch: order !== null && sellerId === TOUR_SELLER_ID && onSellerPage,
    ship: isShipped,
    back: isShipped && !onSellerPage && buyerId === order?.buyerId,
    arrive:
      order !== null &&
      status !== null &&
      ARRIVED.includes(status) &&
      pathname === ROUTES.accountOrder(order.id),
  };
  const text: Record<TourStepId, Pick<TourStep, "hint" | "link">> = {
    buy: {
      hint: "Log in as Ahmed (or any buyer), add a Tick & Tock item to your cart and check out.",
      link: { to: ROUTES.store("tick-tock"), label: "Go to Tick & Tock" },
    },
    switch: {
      hint: "Use Switch to selling at the top, then pick Tick & Tock.",
      link: { to: ROUTES.seller, label: "Open the seller centre" },
    },
    ship: {
      hint: `Open ${number}, choose Mark packed, then Mark shipped.`,
      link: order && { to: ROUTES.sellerOrder(order.id), label: `Open ${number}` },
    },
    back: { hint: "Use Switch to shopping at the top.", link: null },
    arrive: {
      hint: `It arrives about 30 seconds after shipping. Keep ${number} open to watch it change.`,
      link: order && { to: ROUTES.accountOrder(order.id), label: `Open ${number}` },
    },
  };

  const steps = TOUR_STEP_LABELS.map(({ id, label }, index) => ({
    id,
    label,
    ...text[id],
    done: TOUR_STEP_LABELS.slice(index).some((later) => own[later.id]),
  }));
  const current = steps.find(({ done }) => !done)?.id ?? null;

  return {
    steps,
    current,
    orderId: order?.id ?? null,
    orderNumber: order?.number ?? null,
    isComplete: current === null,
  };
};
