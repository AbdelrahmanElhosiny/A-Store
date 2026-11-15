import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import { cancelShipmentAndRestock } from "../fulfilmentActions";
import { decreaseStock, updateItem } from "../itemSlice";
import { cancelShipment } from "../ordersSlice";
import { selectStockById } from "../selectors";
import { BuyerAccount, CartLine, Item } from "../types";

const TOTE = "item-cc-canvas-tote";
const STRAP = "item-tt-leather-watch-strap-20-mm";
const CASE = "item-ps-clear-phone-case";

const storeWith = (change: (seed: ReturnType<typeof buildSeed>) => void = () => {}) => {
  const seed = buildSeed(0);
  change(seed);
  return setupStore(seed);
};
type Store = ReturnType<typeof storeWith>;
const itemOf = (store: Store, id: string) => store.getState().items.find((item) => item.id === id)!;
const variantOf = (store: Store, id: string, variantId: string) =>
  itemOf(store, id).variants!.find((variant) => variant.id === variantId)!;
const cartOf = (store: Store, buyerId: string) =>
  (store.getState().accounts.find(({ id }) => id === buyerId) as BuyerAccount).cart;

describe("item variants in the slices", () => {
  it("decreaseStock lowers the variant and the total", () => {
    const store = storeWith();
    expect(selectStockById(store.getState())[`${TOTE}:${TOTE}-v3`]).toBe(5);
    store.dispatch(decreaseStock([{ itemId: TOTE, variantId: `${TOTE}-v3`, quantity: 2 }]));
    expect(variantOf(store, TOTE, `${TOTE}-v3`).stockNum).toBe(3);
    expect(itemOf(store, TOTE).stockNum).toBe(23);
  });

  it("decreaseStock never goes below 0", () => {
    const store = storeWith();
    store.dispatch(decreaseStock([{ itemId: CASE, variantId: `${CASE}-v1`, quantity: 2 }]));
    expect(variantOf(store, CASE, `${CASE}-v1`).stockNum).toBe(0);
    expect(itemOf(store, CASE).stockNum).toBe(60);
  });

  it("decreaseStock skips a variant that is gone, or a variant item's line without one", () => {
    const store = storeWith();
    const before = itemOf(store, TOTE);
    store.dispatch(
      decreaseStock([
        { itemId: TOTE, variantId: `${TOTE}-v9`, quantity: 2 },
        { itemId: TOTE, quantity: 2 },
      ]),
    );
    expect(itemOf(store, TOTE)).toEqual(before);
  });

  describe("cancel restocks the variant", () => {
    const cancelWith = (variantId: string) => {
      const order = liveOrder(0, [
        {
          id: "s-cc",
          storeId: "store-carry-co",
          lines: [{ itemId: TOTE, variantId, variantLabel: "Large / Black", name: "Canvas tote", price: 35, quantity: 2 }],
        },
      ], { id: "o-cc" });
      const store = storeWith((seed) => {
        seed.orders.push(order);
      });
      const before = itemOf(store, TOTE);
      store.dispatch(
        cancelShipment({
          orderId: "o-cc",
          shipmentId: "s-cc",
          at: 1,
          lines: [{ itemId: TOTE, variantId, quantity: 2 }],
        }),
      );
      return { store, before };
    };

    it("adds to the variant, then re-totals", () => {
      const { store } = cancelWith(`${TOTE}-v4`);
      expect(variantOf(store, TOTE, `${TOTE}-v4`).stockNum).toBe(5);
      expect(itemOf(store, TOTE).stockNum).toBe(27);
    });

    it("a line whose variant id now has another label leaves the stock unchanged", () => {
      // the order's line was Large / Black; the same id now means Large / Charcoal
      const order = liveOrder(Date.now(), [
        {
          id: "s-cc",
          storeId: "store-carry-co",
          lines: [{ itemId: TOTE, variantId: `${TOTE}-v4`, variantLabel: "Large / Black", name: "Canvas tote", price: 35, quantity: 2 }],
        },
      ], { id: "o-cc" });
      const store = storeWith((seed) => {
        seed.orders.push(order);
        // only the store's own seller can cancel
        seed.session.sellerId = "acc-karim";
        seed.items = seed.items.map((item) =>
          item.id === TOTE
            ? {
                ...item,
                options: [item.options![0], { name: "Colour", values: ["Natural", "Charcoal"] }],
                variants: item.variants!.map((variant) =>
                  variant.id === `${TOTE}-v4` ? { ...variant, values: ["Large", "Charcoal"] } : variant,
                ),
              }
            : item,
        );
      });
      const before = itemOf(store, TOTE);
      expect(store.dispatch(cancelShipmentAndRestock({ orderId: "o-cc", shipmentId: "s-cc" }))).toBe(true);
      expect(store.getState().orders.find(({ id }) => id === "o-cc")!.shipments[0].status).toBe("cancelled");
      expect(variantOf(store, TOTE, `${TOTE}-v4`).stockNum).toBe(3);
      expect(itemOf(store, TOTE)).toEqual(before);
    });

    it("the label check lets a matching line through", () => {
      const order = liveOrder(Date.now(), [
        {
          id: "s-cc",
          storeId: "store-carry-co",
          lines: [{ itemId: TOTE, variantId: `${TOTE}-v4`, variantLabel: "Large / Black", name: "Canvas tote", price: 35, quantity: 2 }],
        },
      ], { id: "o-cc" });
      const store = storeWith((seed) => {
        seed.orders.push(order);
        seed.session.sellerId = "acc-karim";
      });
      expect(store.dispatch(cancelShipmentAndRestock({ orderId: "o-cc", shipmentId: "s-cc" }))).toBe(true);
      expect(variantOf(store, TOTE, `${TOTE}-v4`).stockNum).toBe(5);
      expect(itemOf(store, TOTE).stockNum).toBe(27);
    });

    it("a line whose variant is gone leaves the tote unchanged", () => {
      const { store, before } = cancelWith(`${TOTE}-v9`);
      expect(itemOf(store, TOTE)).toEqual(before);
      expect(itemOf(store, TOTE).stockNum).toBe(25);
    });
  });

  it("updateItem re-totals", () => {
    const store = storeWith();
    const strap = itemOf(store, STRAP);
    store.dispatch(
      updateItem({
        ...strap,
        variants: strap.variants!.map((variant) =>
          variant.id === `${STRAP}-v1` ? { ...variant, stockNum: 0 } : variant,
        ),
      }),
    );
    expect(itemOf(store, STRAP).stockNum).toBe(22);
  });

  it("updateItem drops cart lines whose variant is gone", () => {
    const tan: CartLine = { itemId: STRAP, variantId: `${STRAP}-v3`, quantity: 1 };
    const black: CartLine = { itemId: STRAP, variantId: `${STRAP}-v1`, quantity: 1 };
    const watch: CartLine = { itemId: "item-tt-smart-watch", quantity: 1 };
    const store = storeWith((seed) => {
      seed.session.guestCart = [tan, watch];
      seed.accounts.forEach((account) => {
        if (account.id === "acc-ahmed" && account.role === "buyer") account.cart = [tan];
        if (account.id === "acc-omar" && account.role === "buyer") account.cart = [black];
      });
    });
    const strap = itemOf(store, STRAP);
    const update: Item = {
      ...strap,
      options: [{ name: "Colour", values: ["Black", "Brown"] }],
      variants: strap.variants!.slice(0, 2),
    };
    store.dispatch(updateItem(update));
    expect(store.getState().session.guestCart).toEqual([watch]);
    expect(cartOf(store, "acc-ahmed")).toEqual([]);
    expect(cartOf(store, "acc-omar")).toEqual([black]);
    expect(itemOf(store, STRAP).stockNum).toBe(32);
  });
});
