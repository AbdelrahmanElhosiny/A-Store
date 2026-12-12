import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import resetDemoData from "../app/resetDemoData";
import { hydrateFromStorage } from "../app/hydrate";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import { Review } from "./types";

// Every review in the shop. The thunks in reviewActions.ts check who may
// write, edit or reply; the reducers only keep the one-per-line and the
// reply-locks rules. Times come in the payload: reducers never read the clock.
const reviewsSlice = createSlice({
  name: "reviews",
  initialState: initialSeed.reviews,
  reducers: {
    // ordersSlice also listens, and stamps reviewId on the shipment's lines
    reviewAdded: (state, { payload }: PayloadAction<Review>) => {
      const exists = state.some(
        ({ shipmentId, itemId }) => shipmentId === payload.shipmentId && itemId === payload.itemId,
      );
      if (!exists) state.push(payload);
    },

    reviewEdited: (
      state,
      { payload }: PayloadAction<{ id: string; stars: number; text: string; at: number }>,
    ) => {
      const review = state.find(({ id }) => id === payload.id);
      if (!review || review.reply) return;
      review.stars = payload.stars;
      review.text = payload.text;
      review.editedAt = payload.at;
    },

    reviewReplied: (state, { payload }: PayloadAction<{ id: string; text: string; at: number }>) => {
      const review = state.find(({ id }) => id === payload.id);
      if (!review || review.reply) return;
      review.reply = { text: payload.text, at: payload.at };
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).reviews);
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.reviews ?? []);
  },
});

export const { reviewAdded, reviewEdited, reviewReplied } = reviewsSlice.actions;
export default reviewsSlice.reducer;
