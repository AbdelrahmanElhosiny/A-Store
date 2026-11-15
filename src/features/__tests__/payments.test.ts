import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { setupStore } from "../../app/store";
import { ROUTES } from "../../constant/routes";
import useAuth from "../../hooks/useAuth";
import { buildSeed } from "../../seed/buildSeed";
import {
  addPaymentMethod,
  removePaymentMethod,
  setDefaultPaymentMethod,
  updatePaymentMethod,
} from "../accountsSlice";
import { NewCard } from "../cardUtils";
import { selectDefaultPaymentMethod } from "../selectors";
import { BuyerAccount } from "../types";

const NOUR = "acc-nour";

const makeStore = () => setupStore(buildSeed(0));
type TestStore = ReturnType<typeof makeStore>;

const nour = (store: TestStore) =>
  store.getState().accounts.find(({ id }) => id === NOUR) as BuyerAccount;
const byLast4 = (store: TestStore, last4: string) =>
  nour(store).paymentMethods.find((method) => method.last4 === last4)!;
const byNickname = (store: TestStore, nickname: string) =>
  nour(store).paymentMethods.find((method) => method.nickname === nickname)!;
const cod = (store: TestStore) =>
  nour(store).paymentMethods.find(({ id }) => id === "cod")!;
const defaults = (store: TestStore) =>
  nour(store).paymentMethods.filter(({ isDefault }) => isDefault);

const card: NewCard = {
  brand: "visa",
  last4: "1111",
  expMonth: 12,
  expYear: 2039,
  holder: "Nour Adel",
};

describe("payment methods", () => {
  it("addPaymentMethod copies only allowed fields", () => {
    const store = makeStore();
    // what a careless caller might hand over: the form's values
    const leaky = { ...card, number: "4242424242424242", cvv: "123" };
    store.dispatch(addPaymentMethod(NOUR, leaky));
    const added = byLast4(store, "1111");
    expect(Object.keys(added).sort()).toEqual(
      ["brand", "expMonth", "expYear", "holder", "id", "isDefault", "kind", "last4"],
    );
    expect(added).toMatchObject({ kind: "card", brand: "visa", isDefault: false });
    expect(added.id).toMatch(/^pm-/);
    expect(JSON.stringify(store.getState())).not.toContain("4242424242424242");
  });

  it("a raw action can't store the full number either", () => {
    const store = makeStore();
    // dispatched by hand, past prepare and toSavedCard
    store.dispatch({
      type: addPaymentMethod.type,
      payload: {
        buyerId: NOUR,
        method: { ...card, id: "pm-raw", kind: "card", isDefault: false, number: "4242424242424242", cvv: "123" },
        makeDefault: false,
      },
    });
    const added = byLast4(store, "1111");
    expect(Object.keys(added).sort()).toEqual(
      ["brand", "expMonth", "expYear", "holder", "id", "isDefault", "kind", "last4"],
    );
    expect(JSON.stringify(store.getState())).not.toContain("4242424242424242");
    expect(JSON.stringify(store.getState())).not.toContain('"cvv"');
  });

  it("addPaymentMethod keeps the decline flag and nothing else", () => {
    const store = makeStore();
    const declining = { ...card, declines: true, number: "4000000000000002", cvv: "123" } as unknown as NewCard;
    store.dispatch(addPaymentMethod(NOUR, declining));
    const added = byLast4(store, "1111");
    expect(Object.keys(added).sort()).toEqual(
      ["brand", "declines", "expMonth", "expYear", "holder", "id", "isDefault", "kind", "last4"],
    );
    expect(added.declines).toBe(true);
    expect(JSON.stringify(store.getState())).not.toContain("4000000000000002");
    expect(JSON.stringify(store.getState())).not.toContain('"cvv"');

    const other = makeStore();
    other.dispatch(addPaymentMethod(NOUR, { ...card, declines: false } as unknown as NewCard));
    expect("declines" in byLast4(other, "1111")).toBe(false);
  });

  it("refuses a card number typed into the name or nickname", () => {
    const store = makeStore();
    const before = nour(store).paymentMethods;
    store.dispatch(addPaymentMethod(NOUR, { ...card, holder: "4242424242424242" }));
    store.dispatch(addPaymentMethod(NOUR, { ...card, nickname: "4242 4242 4242 4242" }));
    store.dispatch(addPaymentMethod(NOUR, { ...card, nickname: "my 4242-4242-4242-4242" }));
    // past prepare: the holder in the payload itself
    store.dispatch({
      type: addPaymentMethod.type,
      payload: {
        buyerId: NOUR,
        method: { ...card, id: "pm-raw", kind: "card", isDefault: false, holder: "Nour 4242424242424242" },
        makeDefault: false,
      },
    });
    expect(nour(store).paymentMethods).toBe(before);
    const id = byLast4(store, "4242").id;
    store.dispatch(updatePaymentMethod({ buyerId: NOUR, id, changes: { nickname: "4242424242424242" } }));
    expect(nour(store).paymentMethods).toBe(before);
    // 12 digits is still a name or a phone number, not a card
    store.dispatch(addPaymentMethod(NOUR, { ...card, nickname: "Call 0100 000 0042" }));
    expect(byLast4(store, "1111").nickname).toBe("Call 0100 000 0042");
  });

  it("addPaymentMethod with makeDefault moves the default", () => {
    const store = makeStore();
    store.dispatch(addPaymentMethod(NOUR, { ...card, nickname: "Travel" }, true));
    expect(byLast4(store, "1111")).toMatchObject({ isDefault: true, nickname: "Travel" });
    expect(defaults(store)).toHaveLength(1);
  });

  it("cod can't be removed", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    store.dispatch(removePaymentMethod({ buyerId: NOUR, id: "cod" }));
    expect(nour(store).paymentMethods).toHaveLength(3);
    expect(store.getState().accounts).toBe(before);
  });

  it("removing the default card hands default to cod", () => {
    const store = makeStore();
    expect(byLast4(store, "4242").isDefault).toBe(true);
    store.dispatch(removePaymentMethod({ buyerId: NOUR, id: byLast4(store, "4242").id }));
    expect(nour(store).paymentMethods).toHaveLength(2);
    expect(cod(store).isDefault).toBe(true);
    expect(defaults(store)).toHaveLength(1);
  });

  it("removing another card keeps the default", () => {
    const store = makeStore();
    store.dispatch(removePaymentMethod({ buyerId: NOUR, id: byNickname(store, "Work card").id }));
    expect(byLast4(store, "4242").isDefault).toBe(true);
    expect(cod(store).isDefault).toBe(false);
  });

  it("setDefault", () => {
    const store = makeStore();
    store.dispatch(setDefaultPaymentMethod({ buyerId: NOUR, id: byNickname(store, "Work card").id }));
    expect(byNickname(store, "Work card").isDefault).toBe(true);
    expect(defaults(store)).toHaveLength(1);
    store.dispatch(setDefaultPaymentMethod({ buyerId: NOUR, id: "cod" }));
    expect(defaults(store).map(({ id }) => id)).toEqual(["cod"]);
    const before = store.getState().accounts;
    store.dispatch(setDefaultPaymentMethod({ buyerId: NOUR, id: "pm-missing" }));
    expect(store.getState().accounts).toBe(before);
  });

  it("rename", () => {
    const store = makeStore();
    const id = byLast4(store, "4242").id;
    store.dispatch(updatePaymentMethod({ buyerId: NOUR, id, changes: { nickname: "  Travel  " } }));
    expect(byLast4(store, "4242").nickname).toBe("Travel");
    store.dispatch(updatePaymentMethod({ buyerId: NOUR, id, changes: { nickname: "x".repeat(30) } }));
    expect(byLast4(store, "4242").nickname).toHaveLength(24);
    store.dispatch(updatePaymentMethod({ buyerId: NOUR, id, changes: { nickname: "" } }));
    expect("nickname" in byLast4(store, "4242")).toBe(false);
  });

  it("rename ignores cod", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    store.dispatch(updatePaymentMethod({ buyerId: NOUR, id: "cod", changes: { nickname: "Cash" } }));
    expect(store.getState().accounts).toBe(before);
  });

  it("selectDefaultPaymentMethod is the active buyer's", () => {
    const seed = buildSeed(0);
    const store = setupStore({ ...seed, session: { ...seed.session, buyerId: NOUR } });
    expect(selectDefaultPaymentMethod(store.getState())?.last4).toBe("4242");
    const guest = setupStore(buildSeed(0));
    expect(selectDefaultPaymentMethod(guest.getState())).toBeNull();
  });

  it("sign-up comes with cash on delivery", () => {
    const store = makeStore();
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      createElement(Provider, {
        store,
        children: createElement(MemoryRouter, { initialEntries: [ROUTES.signUp] }, children),
      });
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => result.current.signUp({
      userName: "Sara",
      address: "5 Pyramids Road",
      optAddress: "",
      city: "Giza",
      zipCode: "12556",
      phoneNum: "+20 100 000 0042",
    }));
    const { accounts, session } = store.getState();
    const sara = accounts.find(({ id }) => id === session.buyerId) as BuyerAccount;
    expect(sara.name).toBe("Sara");
    expect(sara.paymentMethods).toEqual([{ id: "cod", kind: "cod", isDefault: true }]);
  });
});
