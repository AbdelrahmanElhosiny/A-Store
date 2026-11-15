import { ROUTES } from "../constant/routes";
import { Item, ItemStatus } from "./types";

// The seller's products table: its filters and its link. The orders page
// uses these too, to point a search at the products that match it.

export interface ProductFilters {
  q: string;
  status: ItemStatus | "all";
  stock: "all" | "low" | "out";
}

const DEFAULT_FILTERS: ProductFilters = { q: "", status: "all", stock: "all" };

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
