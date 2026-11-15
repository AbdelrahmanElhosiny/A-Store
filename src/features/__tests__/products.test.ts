import { describe, expect, it } from "vitest";
import { filterProducts, sellerProductsLink, stockLevel } from "../products";
import { buildSeed } from "../../seed/buildSeed";

const items = buildSeed(0).items.filter(({ storeId }) => storeId === "store-tick-tock");
const ALL = { q: "", status: "all", stock: "all" } as const;
const names = (list: { name: string }[]) => list.map(({ name }) => name);

describe("products (the parts the orders search uses)", () => {
  it("search by name or SKU", () => {
    expect(filterProducts(items, { ...ALL, q: "watch" }, 3)).toHaveLength(7);
    expect(filterProducts(items, { ...ALL, q: "t-00" }, 3)).toHaveLength(8);
    expect(filterProducts(items, { ...ALL, q: "watch", status: "draft" }, 3)).toHaveLength(0);
  });

  it("filters by stock", () => {
    expect(names(filterProducts(items, { ...ALL, stock: "low" }, 3))).toEqual(["Smart watch", "Watch winder box"]);
    expect(names(filterProducts(items, { ...ALL, stock: "out" }, 3))).toEqual(["Chronograph, leather strap"]);
    expect(stockLevel(0, 3)).toBe("out");
    expect(stockLevel(3, 3)).toBe("low");
    expect(stockLevel(4, 3)).toBe("ok");
  });

  it("sellerProductsLink leaves the defaults out", () => {
    expect(sellerProductsLink()).toBe("/seller/products");
    expect(sellerProductsLink({ q: "watch" })).toBe("/seller/products?q=watch");
    expect(sellerProductsLink({ status: "active", stock: "low" })).toBe("/seller/products?status=active&stock=low");
  });
});
