import { Item, Variant } from "./types";

// What a price tag shows, pure. An item with variants is "from" its lowest
// price when their prices differ.

export const priceRange = (item: Item): { min: number; max: number } => {
  if (!item.variants?.length) return { min: item.price, max: item.price };
  const prices = item.variants.map(({ price }) => price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
};

// the chosen variant's own price, else the item's lowest ("from" when the
// variants cost different amounts)
export const itemPriceProps = (
  item: Item,
  variant?: Variant | null,
): { price: number; isFrom: boolean; compareAtPrice?: number } => {
  if (variant) return { price: variant.price, isFrom: false };
  const { min, max } = priceRange(item);
  return { price: min, isFrom: min < max };
};
