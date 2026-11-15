import { Item, ProductOption, Variant } from "./types";

// Product variants, pure: an item's options (Size, Colour) make one variant
// per combination of their values, each with its own price, stock and SKU.
// The item's own price and stock are worked out from them (withVariantTotals).

// Two options of 5 and 6 values already make 30 rows: about as long as a
// phone form stays usable, and each saved item stays small.
export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 30;

// ["M", "Red"] -> "M / Red"
export const variantLabel = (values: string[]) => values.join(" / ");

// " S, m ,M,, L " -> ["S", "m", "L"]: the first spelling of a value counts
export const parseOptionValues = (text: string): string[] => {
  const seen = new Set<string>();
  return text
    .split(",")
    .map((value) => value.trim())
    .filter((value) => {
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

// Every combination, the first option outermost: S/Red, S/Blue, L/Red …
export const combinations = (options: ProductOption[]): string[][] =>
  options.length === 0
    ? []
    : options.reduce<string[][]>(
        (combos, { values }) => combos.flatMap((combo) => values.map((value) => [...combo, value])),
        [[]],
      );

// how many combinations, without building them
export const variantCount = (options: ProductOption[]): number =>
  options.length === 0 ? 0 : options.reduce((count, { values }) => count * values.length, 1);

// "<itemId>-v<n>", n from 1 (Phase E's duplicateItem uses the same form)
export const variantId = (itemId: string, n: number) => `${itemId}-v${n}`;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// one more than the highest n among these ids, so a number is never reused
export const nextVariantNumber = (itemId: string, rows: { id: string }[]): number => {
  const pattern = new RegExp(`^${escapeRegExp(itemId)}-v(\\d+)$`);
  return (
    1 +
    rows.reduce((max, { id }) => {
      const match = pattern.exec(id);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0)
  );
};

const sameValues = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

// One row per combination, in combination order. A row whose values match a
// combination exactly is kept as it is (same object, same id), so carts keep
// pointing at the right variant after an unrelated edit. Other combinations
// get a new row numbered past every id in `rows` and `usedIds` (the saved
// item's variants: a value dropped and then another added must not take the
// dropped one's id). Rows that match nothing are dropped.
export const syncVariants = <R extends { id: string; values: string[] }>(
  itemId: string,
  options: ProductOption[],
  rows: R[],
  makeRow: (id: string, values: string[], n: number) => R,
  usedIds: { id: string }[] = [],
): R[] => {
  let n = nextVariantNumber(itemId, [...rows, ...usedIds]);
  return combinations(options).map((values) => {
    const kept = rows.find((row) => sameValues(row.values, values));
    if (kept) return kept;
    const made = makeRow(variantId(itemId, n), values, n);
    n += 1;
    return made;
  });
};

export const hasVariants = (item: Item): boolean => (item.variants?.length ?? 0) > 0;

export const findVariant = (item: Item, id?: string | null): Variant | null =>
  (id && item.variants?.find((variant) => variant.id === id)) || null;

export const findVariantByValues = (item: Item, values: string[]): Variant | null =>
  item.variants?.find((variant) => sameValues(variant.values, values)) ?? null;

// what the product page shows first: the first in stock, else the first
export const defaultVariant = (item: Item): Variant | null =>
  item.variants?.find(({ stockNum }) => stockNum > 0) ?? item.variants?.[0] ?? null;

// The item's stock is the sum of its variants', and its price the lowest
// variant price, so every reader of item.stockNum and item.price (listing,
// stock chips, sorts, seller figures) stays right. A new object only when
// either changes. No options or no variants left: a plain item, without
// either key.
export const withVariantTotals = (item: Item): Item => {
  if (item.options === undefined && item.variants === undefined) return item;
  if (!item.options?.length || !item.variants?.length) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { options, variants, ...plain } = item;
    return plain;
  }
  const stockNum = item.variants.reduce((sum, variant) => sum + variant.stockNum, 0);
  const price = Math.min(...item.variants.map((variant) => variant.price));
  return stockNum === item.stockNum && price === item.price ? item : { ...item, stockNum, price };
};
