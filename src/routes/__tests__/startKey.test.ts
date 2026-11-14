import { expect, it } from "vitest";
import { startKey } from "../startKey";

it("maps paths with an id to a wildcard key", () => {
  expect(startKey("/c/watches/")).toBe("/c/*");
  expect(startKey("/p/item-tt-smart-watch")).toBe("/p/*");
  expect(startKey("/store/tick-tock")).toBe("/store/*");
  expect(startKey("/account/orders/abc")).toBe("/account/orders/*");
});
it("leaves other paths as they are, without the trailing slash", () => {
  expect(startKey("/account/orders")).toBe("/account/orders");
  expect(startKey("/")).toBe("/");
  expect(startKey("/cart/")).toBe("/cart");
  expect(startKey("/seller/products/new")).toBe("/seller/products/new");
});
