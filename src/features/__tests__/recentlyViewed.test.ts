import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { recordView } from "../accountsSlice";
import { removeItem, setItemsStatus } from "../itemSlice";
import { selectRecentlyViewed } from "../selectors";
import { BuyerAccount } from "../types";

const EARBUDS = "item-ps-wireless-earbuds";
const DUFFEL = "item-cc-weekender-duffel";
const POUR = "item-hl-pour-over-coffee-set";
const SMART = "item-tt-smart-watch";

const makeStore = (buyerId: string | null = "acc-ahmed") => {
  const seed = buildSeed(0);
  return setupStore({ ...seed, session: { ...seed.session, buyerId } });
};
const list = (store: ReturnType<typeof makeStore>) =>
  (store.getState().accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount)
    .recentlyViewed;
const view = (store: ReturnType<typeof makeStore>, itemId: string, buyerId = "acc-ahmed") =>
  store.dispatch(recordView({ buyerId, itemId }));

describe("recently viewed", () => {
  it("a new view goes first", () => {
    const store = makeStore();
    view(store, SMART);
    expect(list(store)).toEqual([SMART, EARBUDS, DUFFEL, POUR]);
  });

  it("a repeat view moves to the front", () => {
    const store = makeStore();
    view(store, DUFFEL);
    expect(list(store)).toEqual([DUFFEL, EARBUDS, POUR]);
  });

  it("keeps the last 8", () => {
    const store = makeStore();
    const ids = Array.from({ length: 9 }, (_, i) => `item-new-${i + 1}`);
    ids.forEach((id) => view(store, id));
    expect(list(store)).toEqual(ids.slice(1).reverse());
    expect(list(store)).toHaveLength(8);
    expect(list(store)).not.toContain(ids[0]);
    [EARBUDS, DUFFEL, POUR].forEach((id) => expect(list(store)).not.toContain(id));
  });

  it("already first changes nothing", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    view(store, EARBUDS);
    expect(store.getState().accounts).toBe(before);
  });

  it("not a buyer is a no-op", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    view(store, SMART, "acc-mona");
    expect(store.getState().accounts).toBe(before);
  });

  it("removeItem strips it", () => {
    const store = makeStore();
    store.dispatch(removeItem(DUFFEL));
    expect(list(store)).toEqual([EARBUDS, POUR]);
  });
});

describe("selectRecentlyViewed", () => {
  const names = (store: ReturnType<typeof makeStore>, excludeId?: string) =>
    selectRecentlyViewed(store.getState(), excludeId).map(({ name }) => name);

  it("lists active items in order, without the excluded one", () => {
    const store = makeStore();
    expect(names(store)).toEqual(["Wireless earbuds", "Weekender duffel", "Pour-over coffee set"]);
    expect(names(store, EARBUDS)).toHaveLength(2);
  });

  it("archived items hide", () => {
    const store = makeStore();
    store.dispatch(setItemsStatus({ ids: [DUFFEL], status: "archived" }));
    expect(names(store)).toHaveLength(2);
    expect(list(store)).toHaveLength(3);
  });

  it("guest", () => {
    expect(selectRecentlyViewed(makeStore(null).getState())).toEqual([]);
  });
});
