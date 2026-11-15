import { describe, expect, it } from "vitest";
import {
  combinations,
  defaultVariant,
  parseOptionValues,
  syncVariants,
  variantCount,
  withVariantTotals,
} from "../variants";
import { itemPriceProps, priceRange } from "../pricing";
import { buildSeed } from "../../seed/buildSeed";
import { Item, Variant } from "../types";

const seed = buildSeed(0);
const byId = (id: string) => seed.items.find((item) => item.id === id)!;
const STRAP = "item-tt-leather-watch-strap-20-mm";
const TOTE = "item-cc-canvas-tote";
const CASE = "item-ps-clear-phone-case";

// a form-like row: syncVariants keeps whatever else it carries
const makeRow = (id: string, values: string[]): Variant => ({
  id,
  values,
  price: 1,
  stockNum: 0,
  sku: "X",
});

describe("variants", () => {
  it("parseOptionValues", () => {
    expect(parseOptionValues(" S, m ,M,, L ")).toEqual(["S", "m", "L"]);
  });

  it("combinations, first option outermost", () => {
    expect(
      combinations([
        { name: "Size", values: ["S", "L"] },
        { name: "Colour", values: ["Red", "Blue"] },
      ]),
    ).toEqual([
      ["S", "Red"],
      ["S", "Blue"],
      ["L", "Red"],
      ["L", "Blue"],
    ]);
  });

  it("no options, no combinations", () => {
    expect(combinations([])).toEqual([]);
    expect(variantCount([])).toBe(0);
  });

  it("variantCount", () => {
    const six = ["1", "2", "3", "4", "5", "6"];
    expect(
      variantCount([
        { name: "Size", values: six },
        { name: "Colour", values: six },
      ]),
    ).toBe(36);
  });

  it("syncVariants keeps rows by values", () => {
    const strap = byId(STRAP);
    const rows = strap.variants!;
    const synced = syncVariants(
      STRAP,
      [{ name: "Colour", values: ["Black", "Brown", "Tan", "Green"] }],
      rows,
      makeRow,
    );
    expect(synced.map(({ id }) => id)).toEqual([
      `${STRAP}-v1`,
      `${STRAP}-v2`,
      `${STRAP}-v3`,
      `${STRAP}-v4`,
    ]);
    expect(synced.slice(0, 3)).toEqual(rows);
    synced.slice(0, 3).forEach((row, index) => expect(row).toBe(rows[index]));
    expect(synced[3].values).toEqual(["Green"]);
  });

  it("syncVariants never reuses a number", () => {
    const rows = [makeRow("x-v1", ["A"]), makeRow("x-v3", ["B"])];
    const synced = syncVariants("x", [{ name: "Size", values: ["A", "B", "C"] }], rows, makeRow);
    expect(synced.map(({ id }) => id)).toEqual(["x-v1", "x-v3", "x-v4"]);
  });

  it("syncVariants drops removed values", () => {
    const tote = byId(TOTE);
    const synced = syncVariants(
      TOTE,
      [
        { name: "Size", values: ["Standard"] },
        { name: "Colour", values: ["Natural", "Black"] },
      ],
      tote.variants!,
      makeRow,
    );
    expect(synced.map(({ id }) => id)).toEqual([`${TOTE}-v1`, `${TOTE}-v2`]);
  });

  it("syncVariants numbers past ids it is told were used", () => {
    // Tan was dropped in the form, then Green added: Green must not take Tan's id
    const strap = byId(STRAP);
    const synced = syncVariants(
      STRAP,
      [{ name: "Colour", values: ["Black", "Brown", "Green"] }],
      strap.variants!.slice(0, 2),
      makeRow,
      strap.variants,
    );
    expect(synced[2].id).toBe(`${STRAP}-v4`);
  });

  it("withVariantTotals", () => {
    const tote = byId(TOTE);
    expect(withVariantTotals({ ...tote, stockNum: 1, price: 99 })).toMatchObject({
      stockNum: 25,
      price: 29,
    });
    // already right: the same object back
    expect(withVariantTotals(tote)).toBe(tote);
  });

  it("withVariantTotals with no options strips both keys", () => {
    const strap = byId(STRAP);
    const plain = withVariantTotals({ ...strap, options: [] });
    expect(plain).not.toHaveProperty("options");
    expect(plain).not.toHaveProperty("variants");
    const watch = byId("item-tt-smart-watch");
    expect(withVariantTotals(watch)).toBe(watch);
  });

  it("defaultVariant skips sold out", () => {
    expect(defaultVariant(byId(CASE))?.id).toBe(`${CASE}-v2`);
    expect(defaultVariant(byId("item-tt-smart-watch"))).toBeNull();
    const allOut: Item = {
      ...byId(CASE),
      variants: byId(CASE).variants!.map((variant) => ({ ...variant, stockNum: 0 })),
    };
    expect(defaultVariant(allOut)?.id).toBe(`${CASE}-v1`);
  });

  it("priceRange and itemPriceProps", () => {
    const tote = byId(TOTE);
    expect(priceRange(tote)).toEqual({ min: 29, max: 35 });
    expect(itemPriceProps(tote)).toEqual({ price: 29, isFrom: true, compareAtPrice: 39 });
    expect(itemPriceProps(byId(STRAP))).toEqual({ price: 19, isFrom: false });
    const large = tote.variants!.find(({ id }) => id === `${TOTE}-v4`)!;
    expect(itemPriceProps(tote, large)).toEqual({ price: 35, isFrom: false, compareAtPrice: 39 });
    expect(priceRange(byId("item-tt-smart-watch"))).toEqual({ min: 129, max: 129 });
  });
});
