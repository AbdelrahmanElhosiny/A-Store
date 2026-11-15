import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { toggleWishlist } from "../accountsSlice";
import { setItemsStatus } from "../itemSlice";
import {
  selectIsSaved,
  selectSavedCount,
  selectSavedItems,
  selectWishlistIds,
} from "../selectors";
import { toggleSaved } from "../wishlistActions";
import { BuyerAccount } from "../types";

const DIVER = "item-tt-diver-watch-steel";
const BLANKET = "item-hl-linen-throw-blanket";
const SMART = "item-tt-smart-watch";

const makeStore = (buyerId: string | null = "acc-ahmed") => {
  const seed = buildSeed(0);
  return setupStore({ ...seed, session: { ...seed.session, buyerId } });
};
const ahmed = (store: ReturnType<typeof makeStore>) =>
  store.getState().accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;

describe("wishlist", () => {
  it("toggleWishlist adds to the front and removes", () => {
    const store = makeStore();
    store.dispatch(toggleWishlist({ buyerId: "acc-ahmed", itemId: SMART }));
    expect(ahmed(store).wishlist).toEqual([SMART, DIVER, BLANKET]);
    store.dispatch(toggleWishlist({ buyerId: "acc-ahmed", itemId: SMART }));
    expect(ahmed(store).wishlist).toEqual([DIVER, BLANKET]);
  });

  it("not a buyer is a no-op", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    store.dispatch(toggleWishlist({ buyerId: "acc-mona", itemId: SMART }));
    expect(store.getState().accounts).toBe(before);
  });

  it("guest gets login", () => {
    const store = makeStore(null);
    const before = store.getState();
    expect(store.dispatch(toggleSaved(SMART))).toBe("login");
    expect(store.getState()).toBe(before);
  });

  it("toggleSaved reports added and removed", () => {
    const store = makeStore();
    expect(store.dispatch(toggleSaved(SMART))).toBe("added");
    expect(store.dispatch(toggleSaved(SMART))).toBe("removed");
  });

  it("selectIsSaved and the count", () => {
    const store = makeStore();
    expect(selectIsSaved(store.getState(), DIVER)).toBe(true);
    expect(selectSavedCount(store.getState())).toBe(2);
    const guest = makeStore(null);
    expect(selectSavedCount(guest.getState())).toBe(0);
    expect(selectWishlistIds(guest.getState())).toBe(selectWishlistIds(makeStore(null).getState()));
  });

  it("archived items hide from Saved and the count", () => {
    const store = makeStore();
    store.dispatch(setItemsStatus({ ids: [DIVER], status: "archived" }));
    const state = store.getState();
    expect(selectSavedItems(state).map(({ name }) => name)).toEqual(["Linen throw blanket"]);
    expect(selectSavedCount(state)).toBe(1);
    expect(selectWishlistIds(state)).toHaveLength(2);
    store.dispatch(setItemsStatus({ ids: [DIVER], status: "active" }));
    expect(selectSavedCount(store.getState())).toBe(2);
  });

  it("sold out stays saved", () => {
    const store = makeStore();
    expect(selectSavedItems(store.getState()).map(({ id }) => id)).toContain(BLANKET);
  });
});
