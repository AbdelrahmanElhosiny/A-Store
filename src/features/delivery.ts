import formatPrice from "../utils/formatPrice";
import { Store } from "./types";

type FeeRule = Pick<Store, "deliveryFee" | "freeDeliveryOver">;

// The one delivery rule, for checkout and for the saved order: the store's
// fee, unless the orderable items total reaches the free-delivery amount
// (inclusive).
export const deliveryFeeFor = (store: FeeRule, itemsTotal: number): number =>
  store.freeDeliveryOver !== null && itemsTotal >= store.freeDeliveryOver
    ? 0
    : store.deliveryFee;

// What a store charges, in a few words
export const deliveryText = (store: FeeRule): string => {
  if (store.deliveryFee === 0) return "Free delivery";
  const fee = `Delivery ${formatPrice(store.deliveryFee)}`;
  return store.freeDeliveryOver === null
    ? fee
    : `${fee}, free over ${formatPrice(store.freeDeliveryOver)}`;
};

// How close the items are to free delivery; null when there is nothing to
// reach (a free store, or no threshold)
export const freeDeliveryHint = (store: FeeRule, itemsTotal: number): string | null => {
  const { deliveryFee, freeDeliveryOver } = store;
  if (deliveryFee === 0 || freeDeliveryOver === null) return null;
  return itemsTotal >= freeDeliveryOver
    ? `Free delivery on orders over ${formatPrice(freeDeliveryOver)}`
    : `Add ${formatPrice(freeDeliveryOver - itemsTotal)} more for free delivery`;
};
