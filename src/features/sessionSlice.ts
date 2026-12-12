import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import resetDemoData from "../app/resetDemoData";
import { hydrateFromStorage } from "../app/hydrate";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { dropStaleVariantLines, removeItemsFromCart } from "./cart";
import { removeItem, setItemsStatus, updateItem } from "./itemSlice";
import { withVariantTotals } from "./variants";
import { CartLine, Role } from "./types";

// Dispatched only by the logInAs thunk (cartActions.ts), which checks the
// account first. The guest's cart and the stock ride along so the accounts
// slice can merge the cart in the same step.
interface LogInPayload {
  role: Role;
  accountId: string;
  guestCart: CartLine[];
  stockById: Record<string, number>;
}

const sessionSlice = createSlice({
  name: "session",
  initialState: initialSeed.session,
  reducers: {
    // logIn: the guest's cart has moved to the buyer (accounts slice)
    logIn: (state, action: PayloadAction<LogInPayload>) => {
      const { role, accountId } = action.payload;
      if (role === "buyer") {
        state.buyerId = accountId;
        state.guestCart = [];
      } else state.sellerId = accountId;
    },

    // logOut: one mode at a time
    logOut: (state, action: PayloadAction<{ role: Role }>) => {
      if (action.payload.role === "buyer") state.buyerId = null;
      else state.sellerId = null;
    },

    // rememberPath: where to go back to when switching modes
    rememberPath: (state, action: PayloadAction<{ role: Role; path: string }>) => {
      state.lastPath[action.payload.role] = action.payload.path;
    },

    // setGuestCart: the cart thunks work it out (features/cart.ts)
    setGuestCart: (state, action: PayloadAction<CartLine[]>) => {
      state.guestCart = action.payload;
    },

    // The guided tour. The time comes in the payload: a reducer never
    // reads the clock.
    startTour: (state, action: PayloadAction<{ at: number }>) => {
      state.tour = { status: "active", startedAt: action.payload.at };
    },
    // completed: the card says it's been seen; ended early: as if never started
    endTour: (state, action: PayloadAction<{ completed: boolean }>) => {
      if (action.payload.completed) state.tour = { status: "done" };
      else delete state.tour;
    },
    hideTourCard: (state) => {
      state.tour = { status: "hidden" };
    },
    // the footer's "Try the whole flow": the card again, unless a tour runs
    showTourCard: (state) => {
      if (state.tour?.status !== "active") delete state.tour;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).session);
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.session);
    // a removed item leaves the cart (orders keep their own copy)
    builder.addCase(removeItem, (state, { payload }) => {
      state.guestCart = removeItemsFromCart(state.guestCart, [payload]);
    });
    // so does an item no longer for sale (a draft, or archived)
    builder.addCase(setItemsStatus, (state, { payload }) => {
      if (payload.status !== "active")
        state.guestCart = removeItemsFromCart(state.guestCart, payload.ids);
    });
    // and so does a line whose variant the edit removed
    builder.addCase(updateItem, (state, { payload }) => {
      if (payload.status !== "active")
        state.guestCart = removeItemsFromCart(state.guestCart, [payload.id]);
      state.guestCart = dropStaleVariantLines(state.guestCart, withVariantTotals(payload));
    });
  },
});

export type { LogInPayload };
export const {
  logIn,
  logOut,
  rememberPath,
  setGuestCart,
  startTour,
  endTour,
  hideTourCard,
  showTourCard,
} = sessionSlice.actions;
export default sessionSlice.reducer;
