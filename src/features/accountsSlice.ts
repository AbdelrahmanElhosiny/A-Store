import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import { v4 as uuid } from "uuid";
import resetDemoData from "../app/resetDemoData";
import { hydrateFromStorage } from "../app/hydrate";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { dropStaleVariantLines, mergeCarts, removeItemsFromCart } from "./cart";
import { removeItem, setItemsStatus, updateItem } from "./itemSlice";
import { logIn } from "./sessionSlice";
import { withVariantTotals } from "./variants";
import { NICKNAME_MAX, NewCard, hasCardNumber } from "./cardUtils";
import {
  Account,
  Address,
  BuyerAccount,
  CartLine,
  PaymentMethod,
  SellerAccount,
} from "./types";

export const RECENTLY_VIEWED_MAX = 8;

// what the address form edits: everything but the id and the default flag

export type AddressFields = Omit<Address, "id" | "isDefault">;
const ADDRESS_KEYS: (keyof AddressFields)[] = [
  "label", "name", "line1", "line2", "city", "zipCode", "phoneNum",
];

const findBuyer = (state: Account[], buyerId: string) => {
  const account = state.find(({ id }) => id === buyerId);
  return account?.role === "buyer" ? account : null;
};

// An empty optional line is left out rather than saved as "".
const dropEmptyLine2 = (address: Address) => {
  if (!address.line2) delete address.line2;
};

// cash on delivery: every buyer has it, and it can't be removed or renamed
const COD_ID = "cod";

// A saved card, field by field: whatever else the caller passed (a full
// number, a CVV) is dropped here, not stored.
const toMethod = (card: NewCard, id: string): PaymentMethod => {
  const method: PaymentMethod = {
    id,
    kind: "card",
    brand: card.brand,
    last4: String(card.last4).slice(-4),
    expMonth: card.expMonth,
    expYear: card.expYear,
    holder: card.holder,
    isDefault: false,
  };
  const nickname = card.nickname?.trim().slice(0, NICKNAME_MAX);
  if (nickname) method.nickname = nickname;
  // exactly true, or no key at all
  if (card.declines === true) method.declines = true;
  return method;
};

// Every reducer below leaves the state as it was (same reference) when the
// buyer or the address isn't found. A buyer with any addresses always has
// exactly one default; so does every buyer's list of payment methods, which
// always holds cash on delivery.

const accountsSlice = createSlice({
  name: "accounts",
  initialState: initialSeed.accounts,
  reducers: {
    // addBuyer: from the sign-up form
    addBuyer: (state, action: PayloadAction<BuyerAccount>) => {
      state.push(action.payload);
    },

    // addSeller
    addSeller: (state, action: PayloadAction<SellerAccount>) => {
      state.push(action.payload);
    },

    // setBuyerCart: the cart thunks work it out (features/cart.ts)
    setBuyerCart: (
      state,
      action: PayloadAction<{ accountId: string; cart: CartLine[] }>,
    ) => {
      const { accountId, cart } = action.payload;
      const account = state.find(({ id }) => id === accountId);
      if (account?.role === "buyer") account.cart = cart;
    },

    // toggleWishlist: present leaves, absent joins at the front (newest first)
    toggleWishlist: (state, action: PayloadAction<{ buyerId: string; itemId: string }>) => {
      const { buyerId, itemId } = action.payload;
      const buyer = findBuyer(state, buyerId);
      if (!buyer) return;
      buyer.wishlist = buyer.wishlist.includes(itemId)
        ? buyer.wishlist.filter((id) => id !== itemId)
        : [itemId, ...buyer.wishlist];
    },

    // recordView: the item goes to the front; the list keeps the last
    // RECENTLY_VIEWED_MAX. Already first: nothing changes (same state).
    recordView: (state, action: PayloadAction<{ buyerId: string; itemId: string }>) => {
      const { buyerId, itemId } = action.payload;
      const buyer = findBuyer(state, buyerId);
      if (!buyer || buyer.recentlyViewed[0] === itemId) return;
      buyer.recentlyViewed = [
        itemId,
        ...buyer.recentlyViewed.filter((id) => id !== itemId),
      ].slice(0, RECENTLY_VIEWED_MAX);
    },

    // addAddress: the first address is always the default
    addAddress: {
      prepare: (buyerId: string, fields: AddressFields, makeDefault = false) => ({
        payload: {
          buyerId,
          address: { ...fields, id: `addr-${uuid()}`, isDefault: false } as Address,
          makeDefault,
        },
      }),
      reducer: (
        state,
        action: PayloadAction<{ buyerId: string; address: Address; makeDefault: boolean }>,
      ) => {
        const { buyerId, address, makeDefault } = action.payload;
        const buyer = findBuyer(state, buyerId);
        if (!buyer) return;
        const isDefault = makeDefault || buyer.addresses.length === 0;
        if (isDefault) buyer.addresses.forEach((other) => { other.isDefault = false; });
        const added = { ...address, isDefault };
        dropEmptyLine2(added);
        buyer.addresses.push(added);
      },
    },

    // updateAddress: only the form's fields; the id and default stay
    updateAddress: (
      state,
      action: PayloadAction<{ buyerId: string; id: string; changes: Partial<AddressFields> }>,
    ) => {
      const { buyerId, id, changes } = action.payload;
      const address = findBuyer(state, buyerId)?.addresses.find((a) => a.id === id);
      if (!address) return;
      ADDRESS_KEYS.forEach((key) => {
        const value = changes[key];
        if (key in changes && value !== undefined) address[key] = value;
      });
      if ("line2" in changes) dropEmptyLine2(address);
    },

    // removeAddress: a removed default passes to the first remaining one
    removeAddress: (state, action: PayloadAction<{ buyerId: string; id: string }>) => {
      const { buyerId, id } = action.payload;
      const buyer = findBuyer(state, buyerId);
      const index = buyer?.addresses.findIndex((a) => a.id === id) ?? -1;
      if (!buyer || index === -1) return;
      const [removed] = buyer.addresses.splice(index, 1);
      if (removed.isDefault && buyer.addresses.length > 0)
        buyer.addresses[0].isDefault = true;
    },

    setDefaultAddress: (state, action: PayloadAction<{ buyerId: string; id: string }>) => {
      const { buyerId, id } = action.payload;
      const buyer = findBuyer(state, buyerId);
      if (!buyer?.addresses.some((a) => a.id === id)) return;
      buyer.addresses.forEach((address) => {
        address.isDefault = address.id === id;
      });
    },

    // addPaymentMethod: a card from the add-card form (see toSavedCard)
    addPaymentMethod: {
      prepare: (buyerId: string, card: NewCard, makeDefault = false) => ({
        payload: { buyerId, method: toMethod(card, `pm-${uuid()}`), makeDefault },
      }),
      reducer: (
        state,
        action: PayloadAction<{ buyerId: string; method: PaymentMethod; makeDefault: boolean }>,
      ) => {
        const { buyerId, method, makeDefault } = action.payload;
        const buyer = findBuyer(state, buyerId);
        if (!buyer || method.kind !== "card") return;
        // copied again: the reducer never trusts the payload's extra keys
        const added = toMethod(method as NewCard, method.id);
        // a card number typed into the name or nickname is never saved
        if (hasCardNumber(added.holder ?? "") || hasCardNumber(added.nickname ?? "")) return;
        if (makeDefault) buyer.paymentMethods.forEach((other) => { other.isDefault = false; });
        added.isDefault = makeDefault;
        buyer.paymentMethods.push(added);
      },
    },

    // updatePaymentMethod: only the nickname; "" removes it
    updatePaymentMethod: (
      state,
      action: PayloadAction<{ buyerId: string; id: string; changes: { nickname: string } }>,
    ) => {
      const { buyerId, id, changes } = action.payload;
      if (id === COD_ID) return;
      const method = findBuyer(state, buyerId)?.paymentMethods.find((m) => m.id === id);
      if (!method) return;
      const nickname = changes.nickname.trim().slice(0, NICKNAME_MAX);
      if (hasCardNumber(nickname)) return;
      if (nickname) method.nickname = nickname;
      else delete method.nickname;
    },

    // removePaymentMethod: a removed default passes to cash on delivery
    removePaymentMethod: (state, action: PayloadAction<{ buyerId: string; id: string }>) => {
      const { buyerId, id } = action.payload;
      if (id === COD_ID) return;
      const buyer = findBuyer(state, buyerId);
      const index = buyer?.paymentMethods.findIndex((m) => m.id === id) ?? -1;
      if (!buyer || index === -1) return;
      const [removed] = buyer.paymentMethods.splice(index, 1);
      const cod = buyer.paymentMethods.find((m) => m.id === COD_ID);
      if (removed.isDefault && cod) cod.isDefault = true;
    },

    setDefaultPaymentMethod: (state, action: PayloadAction<{ buyerId: string; id: string }>) => {
      const { buyerId, id } = action.payload;
      const buyer = findBuyer(state, buyerId);
      if (!buyer?.paymentMethods.some((m) => m.id === id)) return;
      buyer.paymentMethods.forEach((method) => {
        method.isDefault = method.id === id;
      });
    },

    // markNotificationsSeen: opening the bell; the time only moves forward
    markNotificationsSeen: (state, action: PayloadAction<{ accountId: string; at: number }>) => {
      const { accountId, at } = action.payload;
      const account = state.find(({ id }) => id === accountId);
      if (account && at > account.notificationsSeenAt) account.notificationsSeenAt = at;
    },

    // renameBuyer: the profile page checks the name is free
    renameBuyer: (state, action: PayloadAction<{ buyerId: string; name: string }>) => {
      const buyer = findBuyer(state, action.payload.buyerId);
      const name = action.payload.name.trim();
      if (buyer && name) buyer.name = name;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).accounts);
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.accounts);
    // what the guest had in the cart moves to the account, so nothing is
    // lost by logging in halfway through shopping
    builder.addCase(logIn, (state, { payload }) => {
      if (payload.role !== "buyer") return;
      const account = state.find(({ id }) => id === payload.accountId);
      if (account?.role !== "buyer") return;
      account.cart = mergeCarts(account.cart, payload.guestCart, payload.stockById);
    });
    // a removed item leaves every cart, wishlist and viewed list (orders keep their copy)
    builder.addCase(removeItem, (state, { payload }) => {
      state.forEach((account) => {
        if (account.role !== "buyer") return;
        account.cart = removeItemsFromCart(account.cart, [payload]);
        account.wishlist = account.wishlist.filter((itemId) => itemId !== payload);
        account.recentlyViewed = account.recentlyViewed.filter((itemId) => itemId !== payload);
      });
    });
    // An item no longer for sale (a draft, or archived) leaves every cart.
    // Wishlists keep it: it may come back.
    const leaveCarts = (state: Account[], ids: string[]) => {
      state.forEach((account) => {
        if (account.role === "buyer") account.cart = removeItemsFromCart(account.cart, ids);
      });
    };
    builder.addCase(setItemsStatus, (state, { payload }) => {
      if (payload.status !== "active") leaveCarts(state, payload.ids);
    });
    // An edited item's lines whose variant is gone leave every cart too
    // (the item as itemSlice stores it, re-totalled).
    builder.addCase(updateItem, (state, { payload }) => {
      if (payload.status !== "active") leaveCarts(state, [payload.id]);
      const item = withVariantTotals(payload);
      state.forEach((account) => {
        if (account.role === "buyer") account.cart = dropStaleVariantLines(account.cart, item);
      });
    });
  },
});

export const {
  addBuyer,
  addSeller,
  setBuyerCart,
  toggleWishlist,
  recordView,
  addAddress,
  updateAddress,
  removeAddress,
  setDefaultAddress,
  addPaymentMethod,
  updatePaymentMethod,
  removePaymentMethod,
  setDefaultPaymentMethod,
  renameBuyer,
  markNotificationsSeen,
} = accountsSlice.actions;
export default accountsSlice.reducer;
