import { describe, expect, it } from "vitest";
import keyBy from "lodash/keyBy";
import { buildSeed } from "../../../seed/buildSeed";
import { summarizeRatings } from "../../reviews";
import { Item } from "../../types";
import { EMPTY_QUERY, ListingQuery } from "../listingQuery";
import { ListingContext, applyListing, facetCounts, matchesSearch } from "../applyListing";

const seed = buildSeed(0);
const unitsSold: Record<string, number> = {};
seed.orders.forEach((order) =>
  order.shipments
    .filter(({ status }) => status !== "cancelled")
    .forEach((shipment) =>
      shipment.lines.forEach(({ itemId, quantity }) => {
        unitsSold[itemId] = (unitsSold[itemId] ?? 0) + quantity;
      }),
    ),
);
// the seed's ratings, per item
const ratings = Object.fromEntries(
  [...new Set(seed.reviews.map(({ itemId }) => itemId))].map((itemId) => [
    itemId,
    summarizeRatings(seed.reviews.filter((review) => review.itemId === itemId)),
  ]),
);
const ctx: ListingContext = { storesById: keyBy(seed.stores, "id"), unitsSold, ratings };
const byName = (name: string) => seed.items.find((item) => item.name === name)!;
const run = (query: Partial<ListingQuery>, items: Item[] = seed.items) =>
  applyListing(items, { ...EMPTY_QUERY, ...query }, ctx);
const names = (items: Item[]) => items.map(({ name }) => name);
// the accessories page's store options: its items, as Category passes them
const accessories = seed.items.filter(({ category }) => category === "accessories");
const storeCounts = (query: Partial<ListingQuery>) =>
  Object.fromEntries(
    facetCounts(accessories, { ...EMPTY_QUERY, ...query }, ctx).stores.map(({ store, count }) => [store.slug, count]),
  );

describe("applyListing", () => {
  it("best-selling watches", () =>
    expect(names(run({ category: "watches" }))).toEqual([
      "Kids' digital watch",
      "Diver watch, steel",
      "Field watch, 38 mm",
      "Minimal quartz watch",
      "Smart watch",
      "Chronograph, leather strap",
    ]));

  it("price sorts", () => {
    expect(run({ category: "watches", sort: "price-asc" }).map(({ price }) => price)).toEqual([24, 59, 95, 129, 159, 189]);
    expect(run({ category: "watches", sort: "price-desc" })[0].name).toBe("Diver watch, steel");
  });

  it("newest uses createdAt, ties by name", () => {
    const base = byName("Ceramic mug");
    const items: Item[] = [
      { ...base, id: "x-old", name: "Zebra mug", createdAt: 100 },
      { ...base, id: "x-b", name: "Bravo mug", createdAt: 200 },
      { ...base, id: "x-a", name: "Alpha mug", createdAt: 200 },
    ];
    expect(names(run({ sort: "newest" }, items))).toEqual(["Alpha mug", "Bravo mug", "Zebra mug"]);
  });

  it("price range and stock", () => {
    expect(names(run({ category: "bags", min: 30, max: 90 })).sort()).toEqual(
      ["City backpack", "Laptop sleeve, 14 inch", "Crossbody sling", "Hiking daypack, 28 L"].sort(),
    );
    expect(run({ category: "bags", min: 30, max: 90, inStock: true })).toHaveLength(3);
  });

  it("on sale", () => {
    expect(run({ onSale: true })).toHaveLength(6);
    expect(names(run({ category: "watches", onSale: true }))).toEqual(["Field watch, 38 mm", "Chronograph, leather strap"]);
    expect(run({ category: "watches", onSale: true, inStock: true })).toHaveLength(1);
  });

  it("filters by store slug", () => {
    expect(run({ category: "accessories", stores: ["carry-co"] })).toHaveLength(2);
    expect(run({ category: "accessories", stores: ["carry-co", "tick-tock"] })).toHaveLength(4);
  });

  it("unknown store slug is ignored", () => {
    expect(run({ category: "watches", stores: ["nope"] })).toHaveLength(6);
    expect(run({ category: "accessories", stores: ["nope", "carry-co"] })).toHaveLength(2);
  });

  it("store facet counts", () => {
    expect(storeCounts({})).toEqual({ "tick-tock": 2, "carry-co": 2, "pocket-signal": 3 });
    expect(storeCounts({ inStock: true })).toEqual({ "tick-tock": 2, "carry-co": 2, "pocket-signal": 2 });
    expect(storeCounts({ stores: ["carry-co"] })).toEqual({ "tick-tock": 2, "carry-co": 2, "pocket-signal": 3 });
    // a store with items after the search stays listed at 0 (shown disabled)
    const all = facetCounts(seed.items, { ...EMPTY_QUERY, category: "accessories" }, ctx).stores;
    expect(all.find(({ store }) => store.slug === "hearth-lane")?.count).toBe(0);
  });

  it("store facet counts with onSale", () => {
    const counts = Object.fromEntries(
      facetCounts(seed.items, { ...EMPTY_QUERY, onSale: true }, ctx).stores.map(({ store, count }) => [store.slug, count]),
    );
    expect(counts).toEqual({ "tick-tock": 2, "carry-co": 2, "pocket-signal": 1, "hearth-lane": 1 });
  });

  it("store facet lists stores left after q, sorted by name; categories in order without zeros", () => {
    const facets = facetCounts(seed.items, { ...EMPTY_QUERY, q: "watch" }, ctx);
    expect(facets.stores.map(({ store }) => store.name)).toEqual(["Tick & Tock"]);
    expect(facets.categories).toEqual([
      { id: "watches", label: "Watches", count: 5 }, // the chronograph never says "watch"
      { id: "accessories", label: "Accessories", count: 2 },
    ]);
    // the category count ignores the category filter itself
    expect(facetCounts(seed.items, { ...EMPTY_QUERY, q: "watch", category: "watches" }, ctx).categories).toEqual(facets.categories);
  });

  it("matchesSearch", () => {
    const backpack = byName("City backpack");
    expect(matchesSearch(backpack, "Carry Co.", "laptop")).toBe(true); // a description word
    expect(matchesSearch(backpack, "Carry Co.", "carry")).toBe(true); // the store name
    expect(matchesSearch(backpack, "Carry Co.", "CITY Backpack")).toBe(true);
    expect(matchesSearch(backpack, "Carry Co.", "")).toBe(true);
    expect(matchesSearch({ ...backpack, name: "Red tote" }, "Carry Co.", "red bag")).toBe(false);
    expect(matchesSearch({ ...backpack, name: "Red bag" }, "Carry Co.", "red bag")).toBe(true);
  });

  it("customer rating sort", () => {
    expect(names(run({ category: "watches", sort: "rating" }))).toEqual([
      "Field watch, 38 mm",
      "Minimal quartz watch",
      "Chronograph, leather strap",
      "Diver watch, steel",
      "Kids' digital watch",
      "Smart watch",
    ]);
    // a tie on the average goes to the item with more reviews, then by name
    const base = byName("Ceramic mug");
    const items: Item[] = [
      { ...base, id: "x-none", name: "Alpha mug" },
      { ...base, id: "x-one", name: "Bravo mug" },
      { ...base, id: "x-two", name: "Zebra mug" },
      { ...base, id: "x-low", name: "Charlie mug" },
    ];
    const rated = {
      ...ctx,
      ratings: {
        "x-one": { average: 4.5, count: 1 },
        "x-two": { average: 4.5, count: 2 },
        "x-low": { average: 2, count: 9 },
      },
    };
    expect(names(applyListing(items, { ...EMPTY_QUERY, sort: "rating" }, rated))).toEqual([
      "Zebra mug",
      "Bravo mug",
      "Charlie mug",
      "Alpha mug",
    ]);
  });

  it("rating filter", () => {
    expect(run({ category: "watches", minRating: 4 })).toHaveLength(2);
    expect(run({ minRating: 4 })).toHaveLength(6);
    expect(run({ minRating: 3 })).toHaveLength(7);
    expect(names(run({ minRating: 3, stores: ["pocket-signal"] }))).toEqual(["Wireless earbuds"]);
    // the facet counts apply it too
    const facets = facetCounts(seed.items, { ...EMPTY_QUERY, minRating: 4 }, ctx);
    expect(Object.fromEntries(facets.stores.map(({ store, count }) => [store.slug, count]))).toEqual({
      "tick-tock": 2,
      "carry-co": 3,
      "pocket-signal": 0,
      "hearth-lane": 1,
    });
  });
});
