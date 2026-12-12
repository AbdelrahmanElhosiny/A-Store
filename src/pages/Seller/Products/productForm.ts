import { CategoryId } from "../../../constant/categories";
import { Item, ItemStatus, ProductOption } from "../../../features/types";
import {
  MAX_VARIANTS,
  hasVariants,
  parseOptionValues,
  syncVariants,
  variantCount,
  withVariantTotals,
} from "../../../features/variants";

// one option as typed: "Size", "S, M, L"
export interface OptionFormRow {
  name: string;
  values: string; // as typed, comma-separated
}

// one variant's row, as text
export interface VariantFormRow {
  id: string;
  values: string[];
  price: string;
  stockNum: string;
  sku: string;
}

// What the product form edits, as text: the store keeps numbers
export interface ProductFormFields {
  name: string;
  description: string;
  price: string;
  stockNum: string;
  compareAtPrice: string; // the "was" price; "" = not on sale
  image: string; // a URL, or a data URL from the picker; "" when there is none
  category: CategoryId | "";
  sku: string;
  status: ItemStatus;
  options: OptionFormRow[];
  variants: VariantFormRow[];
}

// Where the form's whole-product messages go: not on `options` or
// `variants`, where each row's own errors live.
export const VARIANT_COUNT_ERROR = "variantCount";
export const VARIANT_STOCK_ERROR = "variantStock";

// the fields in the order they appear, for FocusFirstError: price and
// stock give way to the options and the variant rows when there are options.
// The two whole-product messages sit after the options and after the rows.
export const productFieldNames = (fields: Pick<ProductFormFields, "options" | "variants">): string[] => [
  "name",
  "description",
  ...(fields.options.length === 0 ? ["price", "stockNum"] : []),
  "compareAtPrice",
  "category",
  "sku",
  ...fields.options.flatMap((_, i) => [`options[${i}].name`, `options[${i}].values`]),
  VARIANT_COUNT_ERROR,
  ...fields.variants.flatMap((_, i) => [`variants[${i}].price`, `variants[${i}].stockNum`, `variants[${i}].sku`]),
  VARIANT_STOCK_ERROR,
  "status",
];

export const toOptions = (rows: OptionFormRow[]): ProductOption[] =>
  rows.map(({ name, values }) => ({ name: name.trim(), values: parseOptionValues(values) }));

// a row's price when it's a valid one
const validPrice = (text: string) => {
  const price = Number(text);
  return text.trim() !== "" && Number.isFinite(price) && price > 0 ? price : null;
};

// The lowest valid price among the rows (or null), and the stock they hold
// (whole, positive numbers only): what an empty "Price" and "Stock" go back
// to when the last option is removed.
export const rowTotals = (rows: VariantFormRow[]): { price: number | null; stockNum: number } => {
  const prices = rows.map(({ price }) => validPrice(price)).filter((price): price is number => price !== null);
  const stockNum = rows.reduce((sum, { stockNum: text }) => {
    const stock = Number(text);
    return Number.isInteger(stock) && stock > 0 ? sum + stock : sum;
  }, 0);
  return { price: prices.length ? Math.min(...prices) : null, stockNum };
};

// The variant rows for the options as typed now: a row whose values are
// unchanged keeps its id, price, stock and SKU. A new row starts at the
// lowest price already set (else the item's), no stock, and the SKU
// "<item SKU>-<n>". usedIds: the saved item's variants, so a value dropped
// and then another added never takes the dropped one's id (a cart may hold
// it). While an option has no values yet, or the options make more than
// MAX_VARIANTS, the rows stay as they are: a half-typed option doesn't wipe
// them, and the schema says what to fix.
export const resyncVariantRows = (
  itemId: string,
  fields: ProductFormFields,
  usedIds: { id: string }[] = [],
): VariantFormRow[] => {
  const options = toOptions(fields.options);
  if (options.some(({ values }) => values.length === 0) || variantCount(options) > MAX_VARIANTS)
    return fields.variants;
  const lowest = rowTotals(fields.variants).price;
  const price = lowest === null ? fields.price : String(lowest);
  const sku = fields.sku.trim().toUpperCase();
  return syncVariants(
    itemId,
    options,
    fields.variants,
    (id, values, n) => ({ id, values, price, stockNum: "0", sku: `${sku}-${n}` }),
    usedIds,
  );
};

// An item with variants starts with Price and Stock empty: they're hidden,
// and removing the last option fills them from the rows as they are then.
export const toFormFields = (item: Item): ProductFormFields => ({
  name: item.name,
  description: item.description,
  price: hasVariants(item) ? "" : String(item.price),
  stockNum: hasVariants(item) ? "" : String(item.stockNum),
  compareAtPrice: item.compareAtPrice === undefined ? "" : String(item.compareAtPrice),
  image: item.image ?? "",
  category: item.category,
  sku: item.sku,
  status: item.status,
  options: (item.options ?? []).map(({ name, values }) => ({ name, values: values.join(", ") })),
  variants: (item.variants ?? []).map(({ id, values, price, stockNum, sku }) => ({
    id,
    values: [...values],
    price: String(price),
    stockNum: String(stockNum),
    sku,
  })),
});

// The form's fields on top of the rest of the item (or a new item's id,
// store and date). The "was" price is deleted when its field is empty. With options, the item's
// price and stock come from its variants; without, it has neither key.
export const fromFormFields = (
  base: Item | Pick<Item, "id" | "storeId" | "createdAt">,
  fields: ProductFormFields,
): Item => {
  const item: Item = {
    ...base,
    name: fields.name.trim(),
    description: fields.description.trim(),
    // Number keeps cents: parseInt turned 12.50 into 12
    price: Number(fields.price),
    stockNum: Number(fields.stockNum),
    category: fields.category as CategoryId,
    sku: fields.sku.trim().toUpperCase(),
    status: fields.status,
  };
  if (fields.compareAtPrice.trim() !== "") item.compareAtPrice = Number(fields.compareAtPrice);
  else delete item.compareAtPrice;
  if (fields.image) item.image = fields.image;
  else delete item.image;
  if (fields.options.length > 0) {
    item.options = toOptions(fields.options);
    item.variants = fields.variants.map(({ id, values, price, stockNum, sku }) => ({
      id,
      values: [...values],
      price: Number(price),
      stockNum: Number(stockNum),
      sku: sku.trim().toUpperCase(),
    }));
  } else {
    delete item.options;
    delete item.variants;
  }
  return withVariantTotals(item);
};
