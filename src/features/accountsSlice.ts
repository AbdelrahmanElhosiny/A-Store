import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import { v4 as uuid } from "uuid";
import resetDemoData from "../app/resetDemoData";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { mergeCarts } from "./cart";
import { removeItem } from "./itemSlice";
import { logIn } from "./sessionSlice";
import { Account, Address, BuyerAccount, CartLine, SellerAccount } from "./types";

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

// Every reducer below leaves the state as it was (same reference) when the
// buyer or the address isn't found. A buyer with any addresses always has
// exactly one default.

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

    // renameBuyer: the profile page checks the name is free
    renameBuyer: (state, action: PayloadAction<{ buyerId: string; name: string }>) => {
      const buyer = findBuyer(state, action.payload.buyerId);
      const name = action.payload.name.trim();
      if (buyer && name) buyer.name = name;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).accounts);
    // what the guest had in the cart moves to the account, so nothing is
    // lost by logging in halfway through shopping
    builder.addCase(logIn, (state, { payload }) => {
      if (payload.role !== "buyer") return;
      const account = state.find(({ id }) => id === payload.accountId);
      if (account?.role !== "buyer") return;
      account.cart = mergeCarts(account.cart, payload.guestCart, payload.stockById);
    });
    // a removed item leaves every cart and wishlist (orders keep their copy)
    builder.addCase(removeItem, (state, { payload }) => {
      state.forEach((account) => {
        if (account.role !== "buyer") return;
        account.cart = account.cart.filter(({ itemId }) => itemId !== payload);
        account.wishlist = account.wishlist.filter((itemId) => itemId !== payload);
      });
    });
  },
});

export const {
  addBuyer,
  addSeller,
  setBuyerCart,
  addAddress,
  updateAddress,
  removeAddress,
  setDefaultAddress,
  renameBuyer,
} = accountsSlice.actions;
export default accountsSlice.reducer;
