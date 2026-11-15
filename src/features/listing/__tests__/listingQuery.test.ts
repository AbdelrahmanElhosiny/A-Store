import { describe, expect, it } from "vitest";
import {
  EMPTY_QUERY,
  ListingQuery,
  RATING_OPTIONS,
  SORT_OPTIONS,
  activeFilterCount,
  clearFilters,
  parseListingQuery,
  serializeListingQuery,
} from "../listingQuery";

// every field is used at least once
const QUERIES: ListingQuery[] = [
  EMPTY_QUERY,
  { ...EMPTY_QUERY, q: "red bag" },
  { ...EMPTY_QUERY, category: "home-kitchen", sort: "price-desc" },
  { ...EMPTY_QUERY, min: 10.25, max: 99 },
  { ...EMPTY_QUERY, stores: ["carry-co", "tick-tock"], inStock: true },
  { q: "a+b & c, d?", category: "audio", sort: "newest", min: 0, max: 50.5, stores: ["pocket-signal"], inStock: true, onSale: false, minRating: null },
  { ...EMPTY_QUERY, category: "watches", onSale: true },
  { ...EMPTY_QUERY, sort: "rating", stores: ["hearth-lane"], minRating: 3 },
];

describe("listingQuery", () => {
  it("reads the spec example", () => expect(parseListingQuery("?sort=price-asc&store=tick-tock")).toEqual({ ...EMPTY_QUERY, sort: "price-asc", stores: ["tick-tock"] }));
  it("junk falls back to defaults", () => expect(parseListingQuery("?min=abc&max=-5&sort=zzz&store=%25%25&instock=yes&category=shoes&sale=yes")).toEqual(EMPTY_QUERY));
  it("min above max is swapped", () => expect(parseListingQuery("?min=100&max=20")).toMatchObject({ min: 20, max: 100 }));
  it("stores: comma list and repeats, deduped and sorted", () => expect(parseListingQuery("?store=tick-tock,carry-co&store=tick-tock").stores).toEqual(["carry-co", "tick-tock"]));
  it("writes canonical order and omits defaults", () =>
    expect(serializeListingQuery({ q: "a b", category: "audio", sort: "newest", min: 10, max: 50.5, stores: ["carry-co", "tick-tock"], inStock: true, onSale: true, minRating: 4 }))
      .toBe("q=a%20b&category=audio&sort=newest&min=10&max=50.5&store=carry-co,tick-tock&instock=1&sale=1&rating=4"));
  it("empty query serializes to an empty string", () => expect(serializeListingQuery(EMPTY_QUERY)).toBe(""));
  it("round-trips", () => QUERIES.forEach((q) => expect(parseListingQuery(serializeListingQuery(q))).toEqual(q)));

  it("trims q and cuts it to 100 characters", () => {
    expect(parseListingQuery(`?q=${"x".repeat(120)}`).q).toHaveLength(100);
    expect(parseListingQuery("?q=%20%20watch%20").q).toBe("watch");
  });
  it("reads a URLSearchParams too", () =>
    expect(parseListingQuery(new URLSearchParams("instock=1&category=bags"))).toEqual({ ...EMPTY_QUERY, category: "bags", inStock: true }));
  it("clearFilters keeps q and sort only", () =>
    expect(clearFilters(QUERIES[5])).toEqual({ ...EMPTY_QUERY, q: QUERIES[5].q, sort: "newest" }));
  it("sale=1 reads as onSale", () => {
    const query = parseListingQuery("?sale=1");
    expect(query.onSale).toBe(true);
    expect(activeFilterCount(query)).toBe(1);
  });
  it("clearFilters drops onSale", () => expect(clearFilters({ ...EMPTY_QUERY, q: "x", onSale: true })).toEqual({ ...EMPTY_QUERY, q: "x" }));
  it("activeFilterCount: price range 1, each store 1, inStock 1, category 1", () => {
    expect(activeFilterCount(EMPTY_QUERY)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_QUERY, q: "x", sort: "newest" })).toBe(0);
    expect(activeFilterCount(QUERIES[4])).toBe(3);
    expect(activeFilterCount(QUERIES[5])).toBe(4);
  });

  it("rating=4|3 reads as minRating; anything else is null", () => {
    expect(parseListingQuery("?rating=4").minRating).toBe(4);
    expect(parseListingQuery("?rating=3").minRating).toBe(3);
    expect(parseListingQuery("?rating=5").minRating).toBeNull();
    expect(parseListingQuery("?rating=x").minRating).toBeNull();
    expect(parseListingQuery("?rating=4.0").minRating).toBeNull();
    expect(EMPTY_QUERY.minRating).toBeNull();
  });
  it("the rating sort and filter are written last", () =>
    expect(serializeListingQuery({ ...EMPTY_QUERY, sort: "rating", minRating: 4 })).toBe("sort=rating&rating=4"));
  it("rating options", () => {
    expect(RATING_OPTIONS).toEqual([
      { value: 4, label: "4 stars & up" },
      { value: 3, label: "3 stars & up" },
    ]);
    expect(SORT_OPTIONS[SORT_OPTIONS.length - 1]).toEqual({ id: "rating", label: "Customer rating" });
    expect(parseListingQuery("?sort=rating").sort).toBe("rating");
  });
  it("activeFilterCount counts minRating and clearFilters drops it", () => {
    expect(activeFilterCount({ ...EMPTY_QUERY, minRating: 3 })).toBe(1);
    expect(activeFilterCount({ ...EMPTY_QUERY, minRating: 4, inStock: true })).toBe(2);
    expect(clearFilters({ ...EMPTY_QUERY, sort: "rating", minRating: 4 })).toEqual({ ...EMPTY_QUERY, sort: "rating" });
  });
});
