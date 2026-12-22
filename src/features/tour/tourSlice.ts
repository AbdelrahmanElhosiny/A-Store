import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import resetDemoData from "../../app/resetDemoData";
import { hydrateFromStorage } from "../../app/hydrate";
import { TourPlace, TourState } from "../types";

// The guided tour. Its saved place has its own slice: the session changes on
// every page, and two tabs saving one slice let the later save win. Whether
// the tour is showing belongs to the tab (tourView) and is never saved. Times
// come in the payload: a reducer never reads the clock.

export const NO_TOUR: TourState = { place: null, isDone: false, isMuted: false, quietSince: null };
// how long Later and Exit keep the offer away
export const QUIET_MS = 3_600_000;
export const FIRST_STEP = "intro-sides";

export const shouldOfferTour = (tour: TourState, now: number): boolean =>
  !tour.isDone && !tour.isMuted && (tour.quietSince === null || now - tour.quietSince >= QUIET_MS);

const tourSlice = createSlice({
  name: "tour",
  initialState: NO_TOUR,
  reducers: {
    startTour: (state, { payload }: PayloadAction<{ at: number }>) => {
      state.place = { step: FIRST_STEP, startedAt: payload.at };
      state.quietSince = null;
    },
    continueTour: (state) => {
      state.quietSince = null;
    },
    setTourPlace: (state, { payload }: PayloadAction<TourPlace>) => {
      state.place = payload;
    },
    finishTour: (state) => {
      state.isDone = true;
      state.place = null;
    },
    // Later and Exit: the place stays
    quietTour: (state, { payload }: PayloadAction<{ at: number }>) => {
      state.quietSince = payload.at;
    },
    muteTour: (state) => {
      state.isMuted = true;
    },
  },
  extraReducers: (builder) => {
    // the place's product and order are gone; the answers about the popup stay
    builder.addCase(resetDemoData, ({ isDone, isMuted }) => ({ ...NO_TOUR, isDone, isMuted }));
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.tour);
  },
});

export interface TourView {
  dialog: "visit" | "button" | null;
  mode: "off" | "running" | "finished";
}

const NO_VIEW: TourView = { dialog: null, mode: "off" };

const tourViewSlice = createSlice({
  name: "tourView",
  initialState: NO_VIEW,
  reducers: {
    openTourDialog: (state, { payload }: PayloadAction<"visit" | "button">) => {
      state.dialog = payload;
    },
    closeTourDialog: (state) => {
      state.dialog = null;
    },
    showTour: (state) => {
      state.mode = "running";
    },
    showTourFinish: (state) => {
      state.mode = "finished";
    },
    hideTour: (state) => {
      state.mode = "off";
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, () => NO_VIEW);
  },
});

// Whether the tour covers this tab's page now. Its place is gone, though the
// view isn't told, after a reset in another tab.
export const selectIsTourShown = ({ tour, tourView }: { tour: TourState; tourView: TourView }): boolean =>
  tourView.mode === "finished" || (tourView.mode === "running" && tour.place !== null);

export const { startTour, continueTour, setTourPlace, finishTour, quietTour, muteTour } =
  tourSlice.actions;
export const { openTourDialog, closeTourDialog, showTour, showTourFinish, hideTour } =
  tourViewSlice.actions;
export const tourViewReducer = tourViewSlice.reducer;
export default tourSlice.reducer;
