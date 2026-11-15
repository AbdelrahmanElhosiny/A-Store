import { CATEGORIES, CategoryId } from "../../constant/categories";

// The listing's state lives in the query string, so a refresh, a shared link
// and Back all keep the shopper's choices. This file turns the query string
// into a ListingQuery and back. Junk is never an error: it falls back to the
// default for that field.

export type SortId = "best" | "price-asc" | "price-desc" | "newest" | "rating";

export const SORT_OPTIONS: { id: SortId; label: string }[] = [
  { id: "best", label: "Best-selling" },
  { id: "price-asc", label: "Price low to high" },
  { id: "price-desc", label: "Price high to low" },
  { id: "newest", label: "Newest" },
  { id: "rating", label: "Customer rating" },
];

export type MinRating = 3 | 4;

// "rating=4" keeps items rated 4 or more
export const RATING_OPTIONS: { value: MinRating; label: string }[] = [
  { value: 4, label: "4 stars & up" },
  { value: 3, label: "3 stars & up" },
];

export interface ListingQuery {
  q: string;
  category: CategoryId | null;
  sort: SortId;
  min: number | null;
  max: number | null;
  stores: string[]; // store slugs, A to Z
  inStock: boolean;
  onSale: boolean;
  minRating: MinRating | null;
}

export const EMPTY_QUERY: ListingQuery = {
  q: "",
  category: null,
  sort: "best",
  min: null,
  max: null,
  stores: [],
  inStock: false,
  onSale: false,
  minRating: null,
};

const MAX_Q_LENGTH = 100;
const PRICE = /^\d+(\.\d{1,2})?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const isCategoryId = (value: unknown): value is CategoryId =>
  CATEGORIES.some(({ id }) => id === value);

const isSortId = (value: unknown): value is SortId =>
  SORT_OPTIONS.some(({ id }) => id === value);

const cleanQ = (q: string) => q.trim().slice(0, MAX_Q_LENGTH);

const readPrice = (value: string | null): number | null =>
  value !== null && PRICE.test(value) ? Number(value) : null;

const readMinRating = (value: string | null): MinRating | null =>
  RATING_OPTIONS.find((option) => String(option.value) === value)?.value ?? null;

// deduplicated, A to Z
const sortedSlugs = (slugs: string[]) => [...new Set(slugs)].sort();

export const parseListingQuery = (
  search: string | URLSearchParams,
): ListingQuery => {
  // URLSearchParams never throws, even on a broken escape like "%%"
  const params = new URLSearchParams(search);
  const category = params.get("category");
  const sort = params.get("sort");
  let min = readPrice(params.get("min"));
  let max = readPrice(params.get("max"));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const stores = params
    .getAll("store")
    .flatMap((value) => value.split(","))
    .filter((slug) => SLUG.test(slug));

  return {
    q: cleanQ(params.get("q") ?? ""),
    category: isCategoryId(category) ? category : null,
    sort: isSortId(sort) ? sort : EMPTY_QUERY.sort,
    min,
    max,
    stores: sortedSlugs(stores),
    inStock: params.get("instock") === "1",
    onSale: params.get("sale") === "1",
    minRating: readMinRating(params.get("rating")),
  };
};

// Canonical order, defaults left out, no leading "?". Written by hand, not
// with URLSearchParams, which would write "+" for spaces and encode commas.
export const serializeListingQuery = (query: ListingQuery): string => {
  const parts: string[] = [];
  const q = cleanQ(query.q);
  if (q) parts.push(`q=${encodeURIComponent(q)}`);
  if (query.category) parts.push(`category=${query.category}`);
  if (query.sort !== EMPTY_QUERY.sort) parts.push(`sort=${query.sort}`);
  if (query.min !== null) parts.push(`min=${query.min}`);
  if (query.max !== null) parts.push(`max=${query.max}`);
  const stores = sortedSlugs(query.stores.filter((slug) => SLUG.test(slug)));
  if (stores.length) parts.push(`store=${stores.join(",")}`);
  if (query.inStock) parts.push("instock=1");
  if (query.onSale) parts.push("sale=1");
  if (query.minRating !== null) parts.push(`rating=${query.minRating}`);
  return parts.join("&");
};

// "Clear all": the search and the sort aren't filters
export const clearFilters = (query: ListingQuery): ListingQuery => ({
  ...EMPTY_QUERY,
  q: query.q,
  sort: query.sort,
});

// the number on the phone's "Filter and sort (N)" button
export const activeFilterCount = (query: ListingQuery): number =>
  (query.min !== null || query.max !== null ? 1 : 0) +
  query.stores.length +
  (query.inStock ? 1 : 0) +
  (query.onSale ? 1 : 0) +
  (query.minRating !== null ? 1 : 0) +
  (query.category ? 1 : 0);
