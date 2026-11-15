import { expect, it } from "vitest";
import { isStoreNameTaken, slugify } from "../slugify";

it.each([
  ["Tick & Tock!", "tick-tock"], ["  Carry Co. ", "carry-co"],
  ["Café 9", "caf-9"], ["", "store"], ["!!!", "store"],
])("slugifies %s", (name, expected) => expect(slugify(name)).toBe(expected));

it("a store name is taken by another store's address or its current name", () => {
  // Carry Co. renamed: its address stays carry-co
  const others = [{ name: "Bag Barn", slug: "carry-co" }];
  expect(isStoreNameTaken("bag barn!", others)).toBe(true);
  expect(isStoreNameTaken("Carry Co.", others)).toBe(true);
  expect(isStoreNameTaken("Bag Barns", others)).toBe(false);
});
