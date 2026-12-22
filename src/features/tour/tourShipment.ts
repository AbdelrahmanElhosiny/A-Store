import { Order, Shipment, TourPlace } from "../types";

export const TOUR_STORE_ID = "store-tick-tock";
export const TOUR_SELLER_ID = "acc-mona";
export const TOUR_BUYER_ID = "acc-ahmed";

// The shipment the saved tour is waiting for the visitor to send: Tick &
// Tock's part of the tour's order. Until the place names that order, it is
// Ahmed's order of the tour's product, placed since the tour started.
export const isTourShipment = (place: TourPlace, order: Order, shipment: Shipment): boolean => {
  if (shipment.storeId !== TOUR_STORE_ID) return false;
  if (place.orderId) return order.id === place.orderId;
  return (
    order.buyerId === TOUR_BUYER_ID &&
    order.placedAt >= place.startedAt &&
    shipment.lines.some(({ itemId }) => itemId === place.itemId)
  );
};
