import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import { isOnSale, itemPriceProps, percentOff } from "../pricing";
import { Item } from "../types";

const seed = buildSeed(0);
const byName = (name: string) => seed.items.find((item) => item.name === name)!;
const tote = seed.items.find(({ id }) => id === "item-cc-canvas-tote")!;

describe("pricing: deals", () => {
  it("isOnSale", () => expect(isOnSale(byName("Field watch, 38 mm"))).toBe(true));

  it("a was price at or below the price is not a sale", () => {
    const watch = byName("Field watch, 38 mm");
    const equal: Item = { ...watch, price: 95, compareAtPrice: 95 };
    const below: Item = { ...watch, price: 100, compareAtPrice: 95 };
    expect(isOnSale(equal)).toBe(false);
    expect(isOnSale(below)).toBe(false);
    expect(itemPriceProps(equal)).not.toHaveProperty("compareAtPrice");
    expect(itemPriceProps(below)).not.toHaveProperty("compareAtPrice");
  });

  it("a was price under 1% above the price is not a sale", () => {
    const watch = byName("Field watch, 38 mm");
    const barely: Item = { ...watch, price: 100, compareAtPrice: 100.4 };
    expect(isOnSale(barely)).toBe(false);
    expect(itemPriceProps(barely)).not.toHaveProperty("compareAtPrice");
    expect(isOnSale({ ...watch, price: 100, compareAtPrice: 101 })).toBe(true);
  });

  it("variants compare against the highest", () => {
    expect(isOnSale({ ...tote, compareAtPrice: 35 })).toBe(false);
    expect(isOnSale({ ...tote, compareAtPrice: 39 })).toBe(true);
  });

  it("percentOff rounds", () => {
    expect([percentOff(95, 119), percentOff(29, 39), percentOff(59, 79), percentOff(38, 48)]).toEqual([20, 26, 25, 21]);
  });

  it("itemPriceProps with a sale", () => {
    expect(itemPriceProps(tote)).toEqual({ price: 29, isFrom: true, compareAtPrice: 39 });
    const v3 = tote.variants!.find(({ id }) => id === `${tote.id}-v3`)!;
    expect(itemPriceProps(tote, v3)).toEqual({ price: 35, isFrom: false, compareAtPrice: 39 });
  });
});
