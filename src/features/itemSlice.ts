import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import findIndex from "lodash/findIndex";
import remove from "lodash/remove";
import resetDemoData from "../app/resetDemoData";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { cancelShipment } from "./ordersSlice";
import { Item, ItemStatus } from "./types";

// the most a shelf holds (the product form's limit too)
const MAX_STOCK = 9999;

// what an order takes from the shelf
interface StockTaken {
  itemId: string;
  variantId?: string;
  quantity: number;
}

const itemSlice = createSlice({
  name: "items",
  initialState: initialSeed.items,
  reducers: {
    // addNewItem
    addNewItem: (state, action: PayloadAction<Item>) => {
      state.push(action.payload);
    },

    // updateItem: an item saved as a draft or archived leaves every cart
    updateItem: (state, action: PayloadAction<Item>) => {
      const index = findIndex(state, { id: action.payload.id });
      if (index !== -1) state[index] = action.payload;
    },

    // removeItem: carts drop it too (accounts and session slices)
    removeItem: (state, action: PayloadAction<string>) => {
      remove(state, { id: action.payload });
    },

    // setItemsStatus: the table's bulk status and Archive. Drafts and
    // archived items leave every cart (accounts and session slices).
    setItemsStatus: (
      state,
      action: PayloadAction<{ ids: string[]; status: ItemStatus }>,
    ) => {
      const { ids, status } = action.payload;
      state.forEach((item) => {
        if (ids.includes(item.id)) item.status = status;
      });
    },

    // adjustStock: the table's bulk "add or remove stock", kept within
    // 0..9999. An item with variants keeps its stock: each variant has its
    // own, and the product form edits those (Phase F).
    adjustStock: (state, action: PayloadAction<{ ids: string[]; by: number }>) => {
      const { ids, by } = action.payload;
      state.forEach((item) => {
        if (!ids.includes(item.id) || item.variants?.length) return;
        item.stockNum = Math.min(Math.max(item.stockNum + by, 0), MAX_STOCK);
      });
    },

    // decreaseStock: never below 0. A variant's stock and the item's total
    // both go down.
    decreaseStock: (state, action: PayloadAction<StockTaken[]>) => {
      action.payload.forEach(({ itemId, variantId, quantity }) => {
        const item = state.find(({ id }) => id === itemId);
        if (!item) return;
        item.stockNum = Math.max(item.stockNum - quantity, 0);
        const variant = variantId
          ? item.variants?.find(({ id }) => id === variantId)
          : undefined;
        if (variant) variant.stockNum = Math.max(variant.stockNum - quantity, 0);
      });
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).items);
    // A cancelled shipment puts its lines back, the opposite of
    // decreaseStock: the variant's stock and the item's total both go up.
    // An archived item is restocked too; a deleted one is skipped. Only the
    // cancel thunk dispatches this, after checking the shipment can be cancelled.
    builder.addCase(cancelShipment, (state, { payload }) => {
      payload.lines.forEach(({ itemId, variantId, quantity }) => {
        const item = state.find(({ id }) => id === itemId);
        if (!item) return;
        item.stockNum = Math.min(item.stockNum + quantity, MAX_STOCK);
        const variant = variantId
          ? item.variants?.find(({ id }) => id === variantId)
          : undefined;
        if (variant) variant.stockNum = Math.min(variant.stockNum + quantity, MAX_STOCK);
      });
    });
  },
});

export const {
  addNewItem,
  updateItem,
  removeItem,
  setItemsStatus,
  adjustStock,
  decreaseStock,
} = itemSlice.actions;
export default itemSlice.reducer;
