import { Item, Variant } from "./types";

// What a price tag shows, pure. An item with variants is "from" its lowest
// price when their prices differ.

export const priceRange = (item: Item): { min: number; max: number } => {
  if (!item.variants?.length) return { min: item.price, max: item.price };
  const prices = item.variants.map(({ price }) => price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
};

// On sale only while the was price is above the item's dearest price: a later
// price edit that overtakes it ends the sale everywhere at once.
// It must also be worth a badge: under 1% off would read "0% off".
export const percentOff = (price: number, compareAtPrice: number): number =>
  Math.round((1 - price / compareAtPrice) * 100);

export const isOnSale = (item: Item): boolean =>
  item.compareAtPrice != null &&
  item.compareAtPrice > priceRange(item).max &&
  percentOff(priceRange(item).max, item.compareAtPrice) >= 1;

// the chosen variant's own price, else the item's lowest ("from" when the
// variants cost different amounts)
export const itemPriceProps = (
  item: Item,
  variant?: Variant | null,
): { price: number; isFrom: boolean; compareAtPrice?: number } => {
  const sale = isOnSale(item) ? { compareAtPrice: item.compareAtPrice } : {};
  if (variant) return { price: variant.price, isFrom: false, ...sale };
  const { min, max } = priceRange(item);
  return { price: min, isFrom: min < max, ...sale };
};
