import { describe, expect, it } from "vitest";
import {
  duplicateItem,
  filterProducts,
  hasVariantsLabel,
  itemIdsWithOrders,
  nextSku,
  parseProductFilters,
  planBulkDelete,
  sellerProductsLink,
  stockLevel,
  unitsSoldByItem,
} from "../products";
import { validateQuickEdit } from "../../pages/Seller/Products/quickEdit";
import { buildSeed } from "../../seed/buildSeed";
import { Item } from "../types";

const seed = buildSeed(0);
const items = seed.items.filter(({ storeId }) => storeId === "store-tick-tock");
// Tick & Tock's shipments with their orders, as useStoreShipments gives them
const entries = seed.orders.flatMap((order) =>
  order.shipments
    .filter(({ storeId }) => storeId === "store-tick-tock")
    .map((shipment) => ({ order, shipment })),
);
const ALL = { q: "", status: "all", stock: "all" } as const;
const names = (list: { name: string }[]) => list.map(({ name }) => name);
const byName = (name: string) => items.find((item) => item.name === name)!;

describe("products", () => {
  it("parseProductFilters defaults", () => {
    expect(parseProductFilters(new URLSearchParams("status=zzz&stock=low"))).toEqual({
      q: "",
      status: "all",
      stock: "low",
    });
    expect(parseProductFilters(new URLSearchParams("q=%20watch%20&status=draft&stock=nope"))).toEqual({
      q: "watch",
      status: "draft",
      stock: "all",
    });
  });

  it("search by name or SKU", () => {
    expect(filterProducts(items, { ...ALL, q: "watch" }, 3)).toHaveLength(7);
    expect(filterProducts(items, { ...ALL, q: "t-00" }, 3)).toHaveLength(8);
    expect(filterProducts(items, { ...ALL, q: "watch", status: "draft" }, 3)).toHaveLength(0);
  });

  it("filters by stock", () => {
    expect(names(filterProducts(items, { ...ALL, stock: "low" }, 3))).toEqual(["Smart watch", "Watch winder box"]);
    expect(names(filterProducts(items, { ...ALL, stock: "out" }, 3))).toEqual(["Chronograph, leather strap"]);
    expect(names(filterProducts(items, { ...ALL, stock: "low" }, 5))).toEqual([
      "Smart watch",
      "Diver watch, steel",
      "Watch winder box",
    ]);
    expect(stockLevel(0, 3)).toBe("out");
    expect(stockLevel(3, 3)).toBe("low");
    expect(stockLevel(4, 3)).toBe("ok");
  });

  it("sellerProductsLink leaves the defaults out", () => {
    expect(sellerProductsLink()).toBe("/seller/products");
    expect(sellerProductsLink({ q: "watch" })).toBe("/seller/products?q=watch");
    expect(sellerProductsLink({ status: "active", stock: "low" })).toBe("/seller/products?status=active&stock=low");
    // a link parses back to the same filters
    const filters = { q: "t-00", status: "archived", stock: "out" } as const;
    const search = sellerProductsLink(filters).split("?")[1];
    expect(parseProductFilters(new URLSearchParams(search))).toEqual(filters);
  });

  it("unitsSoldByItem", () => {
    const sold = unitsSoldByItem(entries);
    expect(sold["item-tt-kids-digital-watch"]).toBe(2);
    expect(sold["item-tt-smart-watch"]).toBe(1);
    // a cancelled shipment adds nothing
    const [first] = entries;
    const cancelled = {
      order: first.order,
      shipment: {
        ...first.shipment,
        id: "ship-cancelled",
        status: "cancelled" as const,
        lines: [{ itemId: "item-tt-smart-watch", name: "Smart watch", price: 129, quantity: 5 }],
      },
    };
    expect(unitsSoldByItem([...entries, cancelled])).toEqual(sold);
    // nor does a returned one
    const returned = { ...cancelled, shipment: { ...cancelled.shipment, status: "returned" as const } };
    expect(unitsSoldByItem([...entries, returned])).toEqual(sold);
  });

  it("itemIdsWithOrders", () => {
    const withOrders = itemIdsWithOrders(seed.orders);
    expect(withOrders.has("item-tt-smart-watch")).toBe(true);
    expect(withOrders.has("item-tt-chronograph-leather-strap")).toBe(false);
  });

  it("planBulkDelete keeps drafts with orders and non-drafts", () => {
    const draft = { ...byName("Smart watch"), id: "d1", status: "draft" } as Item;
    const draftWithOrders = { ...draft, id: "d2" };
    const active = { ...byName("Chronograph, leather strap") };
    const { deletable, skipped } = planBulkDelete([draft, draftWithOrders, active], new Set(["d2"]));
    expect(deletable).toEqual([draft]);
    expect(skipped).toEqual([draftWithOrders, active]);
  });

  it("nextSku", () => {
    expect(nextSku("T", ["T-001", "T-008", "X-120"])).toBe("T-009");
    expect(nextSku("P", [])).toBe("P-001");
    expect(nextSku("T", ["t-099"])).toBe("T-100");
    // a sign-up store's letter can be any character: never a broken pattern
    expect(nextSku("(", ["P-004"])).toBe("P-005");
    expect(nextSku("é", [])).toMatch(/^[A-Z0-9-]{1,20}$/);
  });

  it("duplicateItem", () => {
    const watch = byName("Smart watch");
    const copy = duplicateItem(watch, { id: "n1", sku: "T-009", now: 7 });
    expect(copy).toMatchObject({
      id: "n1",
      name: "Smart watch (copy)",
      status: "draft",
      sku: "T-009",
      createdAt: 7,
      storeId: "store-tick-tock",
      price: watch.price,
      stockNum: watch.stockNum,
    });
    // variants get ids of their own
    const withVariants = {
      ...watch,
      options: [{ name: "Size", values: ["S", "M"] }],
      variants: [
        { id: "v-a", values: ["S"], price: 1, stockNum: 1, sku: "T-001-S" },
        { id: "v-b", values: ["M"], price: 1, stockNum: 1, sku: "T-001-M" },
      ],
    };
    const variantCopy = duplicateItem(withVariants, { id: "n2", sku: "T-010", now: 7 });
    expect(variantCopy.variants?.map(({ id }) => id)).toEqual(["n2-v1", "n2-v2"]);
    expect(withVariants.variants[0].id).toBe("v-a");
  });

  it("validateQuickEdit", () => {
    expect(validateQuickEdit("stockNum", "-1")).toEqual({ ok: false, error: "Can't be below 0" });
    expect(validateQuickEdit("stockNum", "2.5")).toEqual({ ok: false, error: "Enter a whole number" });
    expect(validateQuickEdit("stockNum", "abc")).toEqual({ ok: false, error: "Enter a whole number" });
    expect(validateQuickEdit("stockNum", "")).toEqual({ ok: false, error: "Enter how many are in stock" });
    expect(validateQuickEdit("stockNum", "0")).toEqual({ ok: true, value: 0 });
    expect(validateQuickEdit("price", "0")).toEqual({ ok: false, error: "The price must be more than $0" });
    expect(validateQuickEdit("price", "12.345")).toEqual({ ok: false, error: "At most 2 decimals" });
    expect(validateQuickEdit("price", "12.5")).toEqual({ ok: true, value: 12.5 });
  });

  it("duplicateItem renumbers variants", () => {
    const tote = seed.items.find(({ id }) => id === "item-cc-canvas-tote")!;
    const copy = duplicateItem(tote, { id: "n1", sku: "C-009", now: 7 });
    expect(copy.variants?.map(({ id }) => id)).toEqual(["n1-v1", "n1-v2", "n1-v3", "n1-v4"]);
    expect(copy.variants?.map(({ sku }) => sku)).toEqual(["C-009-1", "C-009-2", "C-009-3", "C-009-4"]);
    expect(copy.variants?.map(({ price, stockNum }) => [price, stockNum])).toEqual(
      tote.variants!.map(({ price, stockNum }) => [price, stockNum]),
    );
    expect(copy.options).toEqual(tote.options);
    expect(copy.options).not.toBe(tote.options);
  });

  it("hasVariantsLabel", () => {
    expect(hasVariantsLabel(byName("Leather watch strap, 20 mm"))).toBe("40 across 3 variants");
  });
});
