import { describe, expect, it, vi } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { submitOrder } from "../checkoutActions";
import { Address, BuyerAccount, PaymentMethod } from "../types";

const OMAR = "acc-omar";
const WATCH = "item-tt-smart-watch"; // 2 in stock
const EXPIRED: PaymentMethod = {
  id: "pm-omar-0005", kind: "card", brand: "amex", last4: "0005", expMonth: 1, expYear: 2020, isDefault: false,
};

// Omar signed in with the smart watch in his cart; the seed at the real
// time, so his cards are months from expiring
const makeStore = (extra: PaymentMethod[] = []) => {
  const seed = buildSeed(Date.now());
  const accounts = seed.accounts.map((account) =>
    account.id === OMAR && account.role === "buyer"
      ? {
        ...account,
        cart: [{ itemId: WATCH, quantity: 1 }],
        paymentMethods: [...account.paymentMethods, ...extra],
      }
      : account);
  return setupStore({ ...seed, accounts, session: { ...seed.session, buyerId: OMAR } });
};
type TestStore = ReturnType<typeof makeStore>;

const omar = (store: TestStore) =>
  store.getState().accounts.find(({ id }) => id === OMAR) as BuyerAccount;
const home = (store: TestStore): Address =>
  omar(store).addresses.find(({ label }) => label === "Home")!;
const stockOf = (store: TestStore, id: string) =>
  store.getState().items.find((item) => item.id === id)!.stockNum;

describe("submitOrder", () => {
  it("a declined card places nothing", () => {
    const store = makeStore();
    const cart = omar(store).cart;
    const result = store.dispatch(
      submitOrder({ shipTo: home(store), paymentMethodId: "pm-omar-declines" }),
    );
    expect(result).toEqual({ ok: false, reason: "declined" });
    expect(store.getState().orders).toHaveLength(13);
    expect(omar(store).cart).toBe(cart);
    expect(stockOf(store, WATCH)).toBe(2);

    const dispatch = vi.fn();
    submitOrder({ shipTo: home(store), paymentMethodId: "pm-omar-declines" })(
      dispatch, store.getState, undefined,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("another method then works", () => {
    const store = makeStore();
    store.dispatch(submitOrder({ shipTo: home(store), paymentMethodId: "pm-omar-declines" }));
    const result = store.dispatch(submitOrder({ shipTo: home(store), paymentMethodId: "cod" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.order.number).toBe("A-10014");
    expect(result.order.payment).toEqual({ kind: "cod", label: "Cash on delivery" });
    expect(store.getState().orders).toHaveLength(14);
    expect(stockOf(store, WATCH)).toBe(1);
    expect(omar(store).cart).toEqual([]);
  });

  it("the label comes from the method", () => {
    const store = makeStore();
    const result = store.dispatch(
      submitOrder({ shipTo: home(store), paymentMethodId: "pm-omar-4444" }),
    );
    expect(result.ok && result.order.payment).toEqual({ kind: "card", label: "Mastercard ending 4444" });
  });

  it("unknown or expired method", () => {
    const store = makeStore([EXPIRED]);
    const before = store.getState();
    ["pm-nope", EXPIRED.id].forEach((paymentMethodId) => {
      const dispatch = vi.fn();
      const result = submitOrder({ shipTo: home(store), paymentMethodId })(
        dispatch, store.getState, undefined,
      );
      expect(result).toEqual({ ok: false, reason: "unusable-payment" });
      expect(dispatch).not.toHaveBeenCalled();
      expect(store.dispatch(submitOrder({ shipTo: home(store), paymentMethodId }))).toEqual({
        ok: false, reason: "unusable-payment",
      });
    });
    expect(store.getState()).toBe(before);
  });

  it("cash on delivery works for an older account that lacks it", () => {
    const store = makeStore();
    const state = store.getState();
    const accounts = state.accounts.map((account) =>
      account.id === OMAR && account.role === "buyer"
        ? { ...account, paymentMethods: account.paymentMethods.filter(({ id }) => id !== "cod") }
        : account);
    const older = setupStore({ ...state, accounts });
    const result = older.dispatch(submitOrder({ shipTo: home(store), paymentMethodId: "cod" }));
    expect(result.ok && result.order.payment).toEqual({ kind: "cod", label: "Cash on delivery" });
  });

  it("nothing in the cart can be ordered", () => {
    const store = makeStore();
    const state = store.getState();
    const accounts = state.accounts.map((account) =>
      account.id === OMAR && account.role === "buyer"
        ? { ...account, cart: [{ itemId: "item-tt-chronograph-leather-strap", quantity: 1 }] }
        : account);
    const soldOut = setupStore({ ...state, accounts });
    expect(soldOut.dispatch(submitOrder({ shipTo: home(store), paymentMethodId: "cod" }))).toEqual({
      ok: false, reason: "nothing-to-order",
    });
    expect(soldOut.getState().orders).toHaveLength(13);
  });
});
