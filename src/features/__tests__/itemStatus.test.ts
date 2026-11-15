import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { adjustStock, setItemsStatus, updateItem } from "../itemSlice";
import { BuyerAccount } from "../types";

const WATCH = "item-tt-smart-watch";
const MUG = "item-hl-ceramic-mug";

// the Smart watch in the guest's cart and in Ahmed's and Omar's, next to a
// mug that stays; Ahmed also has the watch on his wishlist
const makeStore = () => {
  const seed = buildSeed(0);
  const lines = [{ itemId: WATCH, quantity: 1 }, { itemId: MUG, quantity: 2 }];
  return setupStore({
    ...seed,
    accounts: seed.accounts.map((account) =>
      account.role === "buyer" && (account.id === "acc-ahmed" || account.id === "acc-omar")
        ? { ...account, cart: lines, wishlist: account.id === "acc-ahmed" ? [WATCH] : [] }
        : account,
    ),
    session: { ...seed.session, guestCart: lines },
  });
};
type TestStore = ReturnType<typeof makeStore>;
const buyer = (store: TestStore, id: string) =>
  store.getState().accounts.find((account) => account.id === id) as BuyerAccount;
const cartIds = (store: TestStore) => [
  store.getState().session.guestCart.map(({ itemId }) => itemId),
  buyer(store, "acc-ahmed").cart.map(({ itemId }) => itemId),
  buyer(store, "acc-omar").cart.map(({ itemId }) => itemId),
];
const item = (store: TestStore, id: string) => store.getState().items.find((other) => other.id === id)!;

describe("item status", () => {
  it("archiving removes the item from every cart", () => {
    const store = makeStore();
    const orders = store.getState().orders;
    const nour = buyer(store, "acc-nour");
    store.dispatch(setItemsStatus({ ids: [WATCH], status: "archived" }));
    expect(item(store, WATCH).status).toBe("archived");
    expect(cartIds(store)).toEqual([[MUG], [MUG], [MUG]]);
    // the wishlist keeps it, the orders are unchanged, other buyers untouched
    expect(buyer(store, "acc-ahmed").wishlist).toEqual([WATCH]);
    expect(store.getState().orders).toBe(orders);
    expect(buyer(store, "acc-nour")).toBe(nour);
  });

  it("draft also leaves carts, active doesn't", () => {
    const store = makeStore();
    store.dispatch(setItemsStatus({ ids: [WATCH], status: "active" }));
    expect(cartIds(store)).toEqual([[WATCH, MUG], [WATCH, MUG], [WATCH, MUG]]);
    store.dispatch(setItemsStatus({ ids: [WATCH], status: "draft" }));
    expect(item(store, WATCH).status).toBe("draft");
    expect(cartIds(store)).toEqual([[MUG], [MUG], [MUG]]);
  });

  it("updateItem to draft clears carts", () => {
    const store = makeStore();
    store.dispatch(updateItem({ ...item(store, WATCH), price: 119 }));
    expect(cartIds(store)).toEqual([[WATCH, MUG], [WATCH, MUG], [WATCH, MUG]]);
    store.dispatch(updateItem({ ...item(store, WATCH), status: "draft" }));
    expect(cartIds(store)).toEqual([[MUG], [MUG], [MUG]]);
  });

  it("adjustStock clamps", () => {
    const store = makeStore();
    store.dispatch(adjustStock({ ids: [WATCH, MUG], by: -999 }));
    expect(item(store, WATCH).stockNum).toBe(0);
    expect(item(store, MUG).stockNum).toBe(0);
    store.dispatch(adjustStock({ ids: [WATCH], by: 99999 }));
    expect(item(store, WATCH).stockNum).toBe(9999);
    store.dispatch(adjustStock({ ids: [MUG], by: 5 }));
    expect(item(store, MUG).stockNum).toBe(5);
  });

  it("adjustStock skips items with variants", () => {
    const seed = buildSeed(0);
    const store = setupStore({
      ...seed,
      items: seed.items.map((other) =>
        other.id === WATCH
          ? { ...other, options: [{ name: "Size", values: ["S"] }], variants: [{ id: "v", values: ["S"], price: 1, stockNum: 2, sku: "T-001-S" }] }
          : other,
      ),
    });
    store.dispatch(adjustStock({ ids: [WATCH], by: 3 }));
    expect(store.getState().items.find(({ id }) => id === WATCH)!.stockNum).toBe(2);
  });
});
