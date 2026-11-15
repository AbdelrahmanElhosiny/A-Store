import { describe, expect, it } from "vitest";
import keyBy from "lodash/keyBy";
import {
  addToCart,
  dropStaleVariantLines,
  joinCart,
  lineKey,
  mergeCarts,
  removeItemsFromCart,
  rowPrice,
  setLineQuantity,
} from "../cart";
import { buildSeed } from "../../seed/buildSeed";
import { Item } from "../types";

const item = { id: "i1", stockNum: 3 } as Item;

describe("addToCart", () => {
  it("adds a new line at quantity 1", () =>
    expect(addToCart([], item)).toEqual([{ itemId: "i1", quantity: 1 }]));

  it("adds one more but not past the stock", () => {
    expect(addToCart([{ itemId: "i1", quantity: 2 }], item)).toEqual([
      { itemId: "i1", quantity: 3 },
    ]);
    expect(addToCart([{ itemId: "i1", quantity: 3 }], item)).toEqual([
      { itemId: "i1", quantity: 3 },
    ]);
  });

  it("keeps variants of one item on separate lines", () => {
    const cart = addToCart(
      [{ itemId: "i1", variantId: "v1", quantity: 1 }],
      {
        ...item,
        variants: [{ id: "v2", values: ["M"], price: 1, stockNum: 5, sku: "x" }],
      } as Item,
      "v2",
    );
    expect(cart).toHaveLength(2);
    expect(cart[1]).toEqual({ itemId: "i1", variantId: "v2", quantity: 1 });
  });

  it("caps a variant line at the variant's stock", () => {
    const withVariant = {
      ...item,
      stockNum: 9,
      variants: [{ id: "v1", values: ["S"], price: 1, stockNum: 1, sku: "x" }],
    } as Item;
    expect(
      addToCart([{ itemId: "i1", variantId: "v1", quantity: 1 }], withVariant, "v1"),
    ).toEqual([{ itemId: "i1", variantId: "v1", quantity: 1 }]);
  });

  it("doesn't add a sold-out item", () =>
    expect(addToCart([], { ...item, stockNum: 0 })).toEqual([]));
});

describe("setLineQuantity", () => {
  it("0 removes the line", () =>
    expect(setLineQuantity([{ itemId: "i1", quantity: 2 }], "i1", 0)).toEqual([]));

  it("sets an exact quantity, adding the line if needed", () => {
    expect(setLineQuantity([{ itemId: "i1", quantity: 2 }], "i1", 5)).toEqual([
      { itemId: "i1", quantity: 5 },
    ]);
    expect(setLineQuantity([], "i2", 2)).toEqual([{ itemId: "i2", quantity: 2 }]);
  });

  it("only touches the matching variant", () =>
    expect(
      setLineQuantity(
        [
          { itemId: "i1", variantId: "v1", quantity: 1 },
          { itemId: "i1", variantId: "v2", quantity: 1 },
        ],
        "i1",
        0,
        "v2",
      ),
    ).toEqual([{ itemId: "i1", variantId: "v1", quantity: 1 }]));
});

describe("mergeCarts", () => {
  it("caps at stock but keeps the account's own quantity", () => {
    expect(
      mergeCarts(
        [{ itemId: "a", quantity: 1 }],
        [
          { itemId: "a", quantity: 5 },
          { itemId: "b", quantity: 2 },
        ],
        { a: 3, b: 0 },
      ),
    ).toEqual([{ itemId: "a", quantity: 3 }]);
    expect(
      mergeCarts([{ itemId: "a", quantity: 4 }], [{ itemId: "a", quantity: 1 }], {
        a: 2,
      }),
    ).toEqual([{ itemId: "a", quantity: 4 }]);
  });

  it("reads a variant's stock by its line key", () =>
    expect(
      mergeCarts([], [{ itemId: "a", variantId: "v", quantity: 4 }], {
        a: 9,
        "a:v": 2,
      }),
    ).toEqual([{ itemId: "a", variantId: "v", quantity: 2 }]));
});

describe("lineKey", () => {
  it("is the item id, plus the variant id when there is one", () => {
    expect(lineKey({ itemId: "a" })).toBe("a");
    expect(lineKey({ itemId: "a", variantId: "v" })).toBe("a:v");
  });
});

describe("removeItemsFromCart", () => {
  it("drops every line of those items, variants too", () => {
    const cart = [
      { itemId: "a", quantity: 1 },
      { itemId: "b", variantId: "v1", quantity: 2 },
      { itemId: "b", variantId: "v2", quantity: 1 },
      { itemId: "c", quantity: 3 },
    ];
    expect(removeItemsFromCart(cart, ["b", "c"])).toEqual([{ itemId: "a", quantity: 1 }]);
    // nothing to remove: the same array back
    expect(removeItemsFromCart(cart, ["z"])).toBe(cart);
  });
});

describe("variant lines (seed)", () => {
  const seed = buildSeed(0);
  const itemsById = keyBy(seed.items, "id");
  const TOTE = "item-cc-canvas-tote";
  const STRAP = "item-tt-leather-watch-strap-20-mm";
  const tote = itemsById[TOTE];
  const strap = itemsById[STRAP];

  it("addToCart ignores a variant item without a variant", () => {
    const cart: never[] = [];
    expect(addToCart(cart, tote)).toBe(cart);
    expect(addToCart(cart, tote, "nope")).toBe(cart);
  });

  it("variant lines cap at the variant's stock", () => {
    let cart = addToCart([], tote, `${TOTE}-v4`);
    for (let i = 0; i < 3; i += 1) cart = addToCart(cart, tote, `${TOTE}-v4`);
    expect(cart).toEqual([{ itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 3 }]);
  });

  it("joinCart: a missing variant is inactive, not dropped", () => {
    const [row] = joinCart([{ itemId: TOTE, variantId: `${TOTE}-v9`, quantity: 1 }], itemsById);
    expect(row).toMatchObject({ variant: null, orderableNum: 0, problem: "inactive" });
    expect(row.item.id).toBe(TOTE);
    const [plain] = joinCart([{ itemId: TOTE, quantity: 1 }], itemsById);
    expect(plain).toMatchObject({ variant: null, orderableNum: 0, problem: "inactive" });
  });

  it("joinCart: a variant line reads its variant", () => {
    const [row] = joinCart([{ itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 5 }], itemsById);
    expect(row).toMatchObject({ orderableNum: 3, problem: "short", variantId: `${TOTE}-v4` });
    expect(row.variant?.values).toEqual(["Large", "Black"]);
  });

  it("rowPrice", () => {
    const [large, watch] = joinCart(
      [
        { itemId: TOTE, variantId: `${TOTE}-v3`, quantity: 1 },
        { itemId: "item-tt-smart-watch", quantity: 1 },
      ],
      itemsById,
    );
    expect(rowPrice(large)).toBe(35);
    expect(rowPrice(watch)).toBe(129);
  });

  it("dropStaleVariantLines", () => {
    const cart = [
      { itemId: STRAP, variantId: `${STRAP}-v3`, quantity: 1 },
      { itemId: STRAP, variantId: `${STRAP}-v1`, quantity: 2 },
      { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
      { itemId: "item-tt-smart-watch", quantity: 1 },
    ];
    const noTan: Item = {
      ...strap,
      options: [{ name: "Colour", values: ["Black", "Brown"] }],
      variants: strap.variants!.slice(0, 2),
    };
    expect(dropStaleVariantLines(cart, noTan)).toEqual([cart[1], cart[2], cart[3]]);
    // nothing stale: the same array back
    expect(dropStaleVariantLines(cart, strap)).toBe(cart);
    // a line with no variant on an item that has them
    expect(dropStaleVariantLines([{ itemId: STRAP, quantity: 1 }], strap)).toEqual([]);
  });
});
