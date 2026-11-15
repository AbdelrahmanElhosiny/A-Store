import { CATEGORIES, CategoryId } from "../../constant/categories";
import { isOnSale } from "../pricing";
import { Item, RatingSummary, Store } from "../types";
import { EMPTY_QUERY, ListingQuery } from "./listingQuery";

// Filters, sorts and counts a listing's items for a ListingQuery. Pure: the
// pages pass the stores, the units sold and the ratings in.

export interface ListingContext {
  storesById: Record<string, Store>;
  unitsSold: Record<string, number>;
  ratings: Record<string, RatingSummary>; // rated items only
}

// Every lower-cased term must appear in the name, description or store name.
// An empty search matches everything.
export const matchesSearch = (
  item: Item,
  storeName: string,
  q: string,
): boolean => {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const text = `${item.name} ${item.description} ${storeName}`.toLowerCase();
  return terms.every((term) => text.includes(term));
};

// the store ids of the query's slugs; slugs of no known store are dropped
const storeIdsOf = (query: ListingQuery, ctx: ListingContext) => {
  const slugs = new Set(query.stores);
  return new Set(
    Object.values(ctx.storesById)
      .filter(({ slug }) => slugs.has(slug))
      .map(({ id }) => id),
  );
};

type FilterId = "q" | "category" | "price" | "stores" | "inStock" | "onSale";

// the filters in order, leaving out `skip` (for a facet's own count)
const filterItems = (
  items: Item[],
  query: ListingQuery,
  ctx: ListingContext,
  skip?: FilterId,
): Item[] => {
  const storeIds = storeIdsOf(query, ctx);
  return items.filter((item) => {
    if (
      skip !== "q" &&
      !matchesSearch(item, ctx.storesById[item.storeId]?.name ?? "", query.q)
    )
      return false;
    if (skip !== "category" && query.category && item.category !== query.category)
      return false;
    if (skip !== "price") {
      if (query.min !== null && item.price < query.min) return false;
      if (query.max !== null && item.price > query.max) return false;
    }
    if (skip !== "stores" && storeIds.size && !storeIds.has(item.storeId))
      return false;
    if (skip !== "inStock" && query.inStock && item.stockNum <= 0) return false;
    if (skip !== "onSale" && query.onSale && !isOnSale(item)) return false;
    // last; no facet skips it
    if (query.minRating !== null && (ctx.ratings[item.id]?.average ?? 0) < query.minRating)
      return false;
    return true;
  });
};

const byNameThenId = (a: Item, b: Item) =>
  a.name.localeCompare(b.name, "en") || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Highest average first, then the most reviews; unrated items last
const byRating = (ctx: ListingContext) => (a: Item, b: Item) => {
  const ra = ctx.ratings[a.id];
  const rb = ctx.ratings[b.id];
  if (!ra || !rb) return (ra ? 0 : 1) - (rb ? 0 : 1);
  return rb.average - ra.average || rb.count - ra.count;
};

const sortItems = (
  items: Item[],
  sort: ListingQuery["sort"],
  ctx: ListingContext,
): Item[] => {
  if (sort === "rating") {
    const rating = byRating(ctx);
    return [...items].sort((a, b) => rating(a, b) || byNameThenId(a, b));
  }
  const key = (item: Item): number => {
    switch (sort) {
      case "best":
        return -(ctx.unitsSold[item.id] ?? 0);
      case "price-asc":
        return item.price;
      case "price-desc":
        return -item.price;
      case "newest":
        return -item.createdAt;
    }
  };
  return [...items].sort((a, b) => key(a) - key(b) || byNameThenId(a, b));
};

export const applyListing = (
  items: Item[],
  query: ListingQuery,
  ctx: ListingContext,
): Item[] => sortItems(filterItems(items, query, ctx), query.sort, ctx);

export interface ListingFacets {
  stores: { store: Store; count: number }[];
  categories: { id: CategoryId; label: string; count: number }[];
}

// The counts next to each store and category option. Each count applies
// every filter except its own, so ticking a store doesn't zero the others.
export const facetCounts = (
  items: Item[],
  query: ListingQuery,
  ctx: ListingContext,
): ListingFacets => {
  const searched = filterItems(items, { ...EMPTY_QUERY, q: query.q }, ctx);
  const forStores = filterItems(items, query, ctx, "stores");
  const forCategories = filterItems(items, query, ctx, "category");

  const storeIds = new Set(searched.map(({ storeId }) => storeId));
  const stores = Object.values(ctx.storesById)
    .filter(({ id }) => storeIds.has(id))
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .map((store) => ({
      store,
      count: forStores.filter(({ storeId }) => storeId === store.id).length,
    }));

  const categories = CATEGORIES.map(({ id, label }) => ({
    id,
    label,
    count: forCategories.filter((item) => item.category === id).length,
  })).filter(({ count }) => count > 0);

  return { stores, categories };
};
