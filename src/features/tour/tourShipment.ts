import { Order, Shipment, TourPlace } from "../types";

export const TOUR_STORE_ID = "store-tick-tock";

// The shipment the saved tour is waiting for the visitor to send: Tick &
// Tock's part of an order with the tour's product, placed since it started.
export const isTourShipment = (place: TourPlace, order: Order, shipment: Shipment): boolean =>
  shipment.storeId === TOUR_STORE_ID &&
  order.placedAt >= place.startedAt &&
  shipment.lines.some(({ itemId }) => itemId === place.itemId);
