import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import findIndex from "lodash/findIndex";
import remove from "lodash/remove";
import resetDemoData from "../app/resetDemoData";
import { hydrateFromStorage } from "../app/hydrate";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { RestockLine, approveReturn, cancelShipment } from "./ordersSlice";
import { Item, ItemStatus } from "./types";
import { findVariant, hasVariants, variantLabel, withVariantTotals } from "./variants";

// the most a shelf holds (the product form's limit too)
const MAX_STOCK = 9999;

// what an order takes from the shelf
interface StockTaken {
  itemId: string;
  variantId?: string;
  quantity: number;
}

// One line's stock change, `change` turning the old count into the new.
// An item with variants changes only the line's variant, then its total is
// worked out again. A line whose variant is gone (or that names none)
// changes nothing, and nor does one whose label no longer matches: the
// seller changed that variant's values since, so the id means another
// variant now. A plain item changes its own stock.
const changeStock = (
  state: Item[],
  { itemId, variantId, variantLabel: label }: { itemId: string; variantId?: string; variantLabel?: string },
  change: (stockNum: number) => number,
) => {
  const index = state.findIndex(({ id }) => id === itemId);
  if (index === -1) return;
  const item = state[index];
  if (!hasVariants(item)) {
    if (!variantId) item.stockNum = change(item.stockNum);
    return;
  }
  const variant = findVariant(item, variantId);
  if (!variant || (label !== undefined && variantLabel(variant.values) !== label)) return;
  variant.stockNum = change(variant.stockNum);
  state[index] = withVariantTotals(item);
};

// Lines back on the shelf (a cancel, an approved return), the opposite of
// decreaseStock: the variant goes up (to 9999 at most), and the item's
// total with it.
const restock = (state: Item[], lines: RestockLine[]) =>
  lines.forEach((line) =>
    changeStock(state, line, (stockNum) => Math.min(stockNum + line.quantity, MAX_STOCK)),
  );

const itemSlice = createSlice({
  name: "items",
  initialState: initialSeed.items,
  reducers: {
    // addNewItem: its stock and price come from its variants, if any
    addNewItem: (state, action: PayloadAction<Item>) => {
      state.push(withVariantTotals(action.payload));
    },

    // updateItem: re-totalled from its variants. An item saved as a draft
    // or archived leaves every cart, and so does a line whose variant is
    // gone (accounts and session slices).
    updateItem: (state, action: PayloadAction<Item>) => {
      const index = findIndex(state, { id: action.payload.id });
      if (index !== -1) state[index] = withVariantTotals(action.payload);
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

    // decreaseStock: never below 0. A variant goes down, and the item's
    // total with it.
    decreaseStock: (state, action: PayloadAction<StockTaken[]>) => {
      action.payload.forEach((line) =>
        changeStock(state, line, (stockNum) => Math.max(stockNum - line.quantity, 0)),
      );
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).items);
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.items);
    // A cancelled shipment, or an approved return, puts its lines back. An
    // archived item is restocked too; a deleted item or variant is skipped,
    // and so is a variant whose label changed since the order (the thunks
    // pass each line's label, from restockLinesOf). Only the cancel and
    // approve thunks dispatch these, after checking the shipment can move:
    // that check is what keeps a restock to once.
    builder.addCase(cancelShipment, (state, { payload }) => restock(state, payload.lines));
    builder.addCase(approveReturn, (state, { payload }) => restock(state, payload.lines));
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
