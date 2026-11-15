import { ROUTES } from "../constant/routes";
import { countUnitsSold } from "./selectors";
import type { StoreShipment } from "./sellerOrders";
import { Item, ItemStatus, Order } from "./types";
import { variantId } from "./variants";

// The seller's products table: its filters and its link, units sold, what a
// bulk delete may remove, the next SKU and a copy of a product. The orders
// page uses the filters too, to point a search at the products that match
// it. The quick edits' check (validateQuickEdit) is in
// pages/Seller/Products/quickEdit.ts, next to the form's schema, so the
// orders page doesn't load Yup.

export interface ProductFilters {
  q: string;
  status: ItemStatus | "all";
  stock: "all" | "low" | "out";
}

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
};

const DEFAULT_FILTERS: ProductFilters = { q: "", status: "all", stock: "all" };
const STATUSES: ProductFilters["status"][] = ["all", "active", "draft", "archived"];
const STOCKS: ProductFilters["stock"][] = ["all", "low", "out"];

const oneOf = <T extends string>(value: string | null, allowed: T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

// the address's filters; anything it doesn't know is the default
export const parseProductFilters = (params: URLSearchParams): ProductFilters => ({
  q: (params.get("q") ?? "").trim(),
  status: oneOf(params.get("status"), STATUSES, DEFAULT_FILTERS.status),
  stock: oneOf(params.get("stock"), STOCKS, DEFAULT_FILTERS.stock),
});

// 0 is sold out; 1 up to the store's threshold is low
export const stockLevel = (stockNum: number, lowStockAt: number): "out" | "low" | "ok" => {
  if (stockNum <= 0) return "out";
  return stockNum <= lowStockAt ? "low" : "ok";
};

// q: in the name or SKU, any case
export const filterProducts = (
  items: Item[],
  filters: ProductFilters,
  lowStockAt: number,
): Item[] => {
  const needle = filters.q.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!needle ||
        item.name.toLowerCase().includes(needle) ||
        item.sku.toLowerCase().includes(needle)) &&
      (filters.status === "all" || item.status === filters.status) &&
      (filters.stock === "all" || stockLevel(item.stockNum, lowStockAt) === filters.stock),
  );
};

// ROUTES.sellerProducts with the filters that aren't the defaults
export const sellerProductsLink = (filters: Partial<ProductFilters> = {}): string => {
  const params = new URLSearchParams();
  const q = (filters.q ?? "").trim();
  if (q) params.set("q", q);
  if (filters.status && filters.status !== DEFAULT_FILTERS.status) params.set("status", filters.status);
  if (filters.stock && filters.stock !== DEFAULT_FILTERS.stock) params.set("stock", filters.stock);
  const search = params.toString();
  return search ? `${ROUTES.sellerProducts}?${search}` : ROUTES.sellerProducts;
};

// one store's units sold, by the same rule as selectUnitsSoldByItem
// (cancelled and returned shipments sell nothing)
export const unitsSoldByItem = (entries: StoreShipment[]): Record<string, number> =>
  countUnitsSold(entries.map(({ shipment }) => shipment));

// Items on any order, in any status, cancelled too: these are archived,
// never deleted, so past orders and customer pages keep them.
export const itemIdsWithOrders = (orders: Order[]): Set<string> =>
  new Set(
    orders.flatMap(({ shipments }) =>
      shipments.flatMap(({ lines }) => lines.map(({ itemId }) => itemId)),
    ),
  );

// One item's menu offers Delete when no order has it.
export const canDelete = (item: Item, withOrders: Set<string>): boolean =>
  !withOrders.has(item.id);

// "Delete drafts" removes only drafts that no order has; the rest stay.
export const planBulkDelete = (
  selected: Item[],
  withOrders: Set<string>,
): { deletable: Item[]; skipped: Item[] } => {
  const deletable = selected.filter(
    (item) => item.status === "draft" && canDelete(item, withOrders),
  );
  return { deletable, skipped: selected.filter((item) => !deletable.includes(item)) };
};

// The store's letter and one more than its highest number: T-009 after
// T-008. Other letters' SKUs and hand-made ones don't count. A store made
// at sign-up takes its name's first character as its letter, which may not
// be a letter or digit ("(RED) Shop"): its SKUs start with P.
const SKU_FALLBACK_LETTER = "P";
export const nextSku = (letter: string, skus: string[]): string => {
  const prefix = /^[A-Z0-9]$/i.test(letter) ? letter.toUpperCase() : SKU_FALLBACK_LETTER;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");
  const highest = skus.reduce((max, sku) => {
    const match = pattern.exec(sku.trim());
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${prefix}-${String(highest + 1).padStart(3, "0")}`;
};

// the name field's limit, less " (copy)"
const COPY_SUFFIX = " (copy)";
const NAME_MAX = 60;

// A new draft like the item, to start a similar product from
export const duplicateItem = (
  item: Item,
  { id, sku, now }: { id: string; sku: string; now: number },
): Item => {
  const copy: Item = {
    ...item,
    id,
    sku,
    name: `${item.name.slice(0, NAME_MAX - COPY_SUFFIX.length)}${COPY_SUFFIX}`,
    status: "draft",
    createdAt: now,
  };
  if (item.options) copy.options = item.options.map((option) => ({ ...option, values: [...option.values] }));
  // the copy's own variant ids and SKUs, numbered from 1 in variant order
  if (item.variants)
    copy.variants = item.variants.map((variant, index) => ({
      ...variant,
      id: variantId(id, index + 1),
      values: [...variant.values],
      sku: `${sku}-${index + 1}`,
    }));
  return copy;
};

// the products table's stock for an item with variants: "40 across 3 variants"
export const hasVariantsLabel = (item: Item): string => {
  const count = item.variants?.length ?? 0;
  return `${item.stockNum} across ${count} ${count === 1 ? "variant" : "variants"}`;
};
