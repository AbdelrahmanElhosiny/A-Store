import { describe, expect, it } from "vitest";
import keyBy from "lodash/keyBy";
import { joinCart } from "../cart";
import {
  addressProblem,
  checkoutTotals,
  groupCartByStore,
  isAddressComplete,
  isUsablePayment,
  pickAddress,
  pickPayment,
} from "../checkout";
import { buildOrder } from "../orderBuild";
import { buildSeed } from "../../seed/buildSeed";
import { Address, Item, PaymentMethod } from "../types";

const NOW = new Date(2026, 10, 14).getTime();
const seed = buildSeed(NOW);
const itemsById = keyBy(seed.items, "id");
const storesById = keyBy(seed.stores, "id");

const item = (id: string, extra: Partial<Item> = {}) =>
  ({ id, storeId: "s1", name: id, price: 10, stockNum: 5, status: "active", ...extra }) as Item;

describe("groupCartByStore with variants", () => {
  it("groupCartByStore uses the variant price", () => {
    const TOTE = "item-cc-canvas-tote";
    const rows = joinCart(
      [
        { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
        { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 2 },
      ],
      itemsById,
    );
    const [group] = groupCartByStore(rows, storesById);
    expect(group.store.name).toBe("Carry Co.");
    expect(group.itemsTotal).toBe(93);
  });
});

describe("delivery fees", () => {
  const WATCH = "item-tt-smart-watch";
  const TOTE = "item-cc-canvas-tote";
  const cart = [
    { itemId: WATCH, quantity: 1 },
    { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
  ];

  it("groups carry the store fee", () => {
    const groups = groupCartByStore(joinCart(cart, itemsById), storesById);
    expect(groups.map(({ store, deliveryFee }) => [store.name, deliveryFee])).toEqual([
      ["Tick & Tock", 0],
      ["Carry Co.", 5],
    ]);
    expect(checkoutTotals(groups)).toEqual({ units: 2, itemsTotal: 158, delivery: 5, total: 163 });
  });

  it("a cart row whose store is missing is skipped by checkout and by buildOrder", () => {
    const without = { ...storesById };
    delete without["store-carry-co"];
    const groups = groupCartByStore(joinCart(cart, itemsById), without);
    expect(groups.map(({ store }) => store.id)).toEqual(["store-tick-tock"]);
    const order = buildOrder({
      id: "o1", number: "A-10099", buyerId: "b", now: NOW, cart, itemsById, storesById: without,
      shipTo: {} as Address, payment: { kind: "cod", label: "Cash on delivery" },
    });
    expect(order.shipments.map(({ storeId }) => storeId)).toEqual(["store-tick-tock"]);
  });
});

describe("joinCart", () => {
  it("drops missing items and names each problem", () => {
    const byId = {
      ok: item("ok"),
      draft: item("draft", { status: "draft" }),
      sold: item("sold", { stockNum: 0 }),
      short: item("short", { stockNum: 2 }),
    };
    const rows = joinCart(
      [
        { itemId: "ok", quantity: 1 },
        { itemId: "gone", quantity: 1 },
        { itemId: "draft", quantity: 2 },
        { itemId: "sold", quantity: 1 },
        { itemId: "short", quantity: 5 },
      ],
      byId,
    );
    expect(rows.map(({ item, quantity, orderableNum, problem }) => [item.id, quantity, orderableNum, problem])).toEqual([
      ["ok", 1, 1, null],
      ["draft", 2, 0, "inactive"],
      ["sold", 1, 0, "sold-out"],
      ["short", 5, 2, "short"],
    ]);
  });

  it("reads a variant line's own stock", () => {
    const shirt = item("shirt", {
      stockNum: 9,
      variants: [{ id: "m", values: ["M"], price: 12, stockNum: 1, sku: "S-M" }],
    });
    const [row] = joinCart([{ itemId: "shirt", variantId: "m", quantity: 3 }], { shirt });
    expect(row).toMatchObject({ orderableNum: 1, problem: "short" });
  });
});

const address = (id: string, extra: Partial<Address> = {}): Address => ({
  id,
  label: id,
  name: "Ahmed",
  line1: "14 Nile Street",
  city: "Cairo",
  zipCode: "11511",
  phoneNum: "+20 100 000 0001",
  isDefault: false,
  ...extra,
});

describe("addresses", () => {
  const home = address("home", { isDefault: true });
  const work = address("work");

  it("an address without a city is incomplete", () => {
    expect(isAddressComplete(home)).toBe(true);
    expect(isAddressComplete(address("old", { city: "" }))).toBe(false);
  });

  it("names the first field in the form that needs fixing", () => {
    expect(addressProblem(home)).toBeNull();
    expect(addressProblem(address("old", { city: "" }))).toBe("Enter a city");
    expect(addressProblem(address("two", { zipCode: "!!", phoneNum: "12" }))).toBe("Enter a valid ZIP code");
    expect(addressProblem(address("both", { line1: "", phoneNum: "" }))).toBe("Enter a delivery address");
  });

  it("picks the chosen address", () => {
    expect(pickAddress([home, work], "work")).toBe(work);
  });

  it("falls back to the default once the chosen one is removed", () => {
    expect(pickAddress([home], "work")).toBe(home);
  });

  it("skips an incomplete default", () => {
    const oldHome = address("home", { isDefault: true, city: "" });
    expect(pickAddress([oldHome, work], null)).toBe(work);
    expect(pickAddress([oldHome, work], "home")).toBe(work);
  });

  it("an empty book gives null", () => {
    expect(pickAddress([], null)).toBeNull();
    expect(pickAddress([address("old", { city: "" })], null)).toBeNull();
  });
});

describe("payment", () => {
  const cod: PaymentMethod = { id: "cod", kind: "cod", isDefault: false };
  const card = (id: string, expYear: number, isDefault = false): PaymentMethod => ({
    id, kind: "card", brand: "visa", last4: "4242", expMonth: 12, expYear, isDefault,
  });

  it("cash on delivery and an unexpired card are usable", () => {
    expect(isUsablePayment(cod, NOW)).toBe(true);
    expect(isUsablePayment(card("new", 2030), NOW)).toBe(true);
    expect(isUsablePayment(card("old", 2020), NOW)).toBe(false);
  });

  it("an expired pick falls back to the default", () => {
    const methods = [card("default", 2030, true), card("old", 2020), cod];
    expect(pickPayment(methods, "old", NOW).id).toBe("default");
    expect(pickPayment(methods, "cod", NOW).id).toBe("cod");
  });

  it("an expired default falls back to cash on delivery", () => {
    const methods = [card("old", 2020, true), card("new", 2030), cod];
    expect(pickPayment(methods, null, NOW)).toBe(cod);
  });

  it("cash on delivery even when the account has none saved", () => {
    expect(pickPayment([card("old", 2020, true)], null, NOW)).toMatchObject({ kind: "cod" });
  });
});

describe("the review", () => {
  const rows = joinCart(
    [
      { itemId: "item-tt-smart-watch", quantity: 2 },
      { itemId: "item-cc-city-backpack", quantity: 1 },
      { itemId: "item-tt-chronograph-leather-strap", quantity: 1 },
    ],
    itemsById,
  );

  it("groups orderable rows by store, in first-seen order", () => {
    const groups = groupCartByStore(rows, storesById);
    expect(groups.map(({ store }) => store.name)).toEqual(["Tick & Tock", "Carry Co."]);
    expect(groups.map(({ itemsTotal }) => itemsTotal)).toEqual([258, 65]);
    expect(groups[0].rows.map(({ item }) => item.id)).toEqual(["item-tt-smart-watch"]);
    expect(groups.map(({ deliveryFee }) => deliveryFee)).toEqual([0, 0]);
  });

  it("charges a store's fee under its free-delivery threshold, as buildOrder does", () => {
    const stores = {
      ...storesById,
      "store-tick-tock": { ...storesById["store-tick-tock"], deliveryFee: 5, freeDeliveryOver: 300 },
      "store-carry-co": { ...storesById["store-carry-co"], deliveryFee: 4, freeDeliveryOver: 65 },
    };
    const groups = groupCartByStore(rows, stores);
    expect(groups.map(({ deliveryFee }) => deliveryFee)).toEqual([5, 0]);
    expect(checkoutTotals(groups)).toEqual({ units: 3, itemsTotal: 323, delivery: 5, total: 328 });
  });

  it("adds up the order", () => {
    expect(checkoutTotals(groupCartByStore(rows, storesById))).toEqual({
      units: 3,
      itemsTotal: 323,
      delivery: 0,
      total: 323,
    });
  });
});
