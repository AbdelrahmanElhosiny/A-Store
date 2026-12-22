import { describe, expect, it } from "vitest";
import { setupStore } from "../../../app/store";
import resetDemoData from "../../../app/resetDemoData";
import { hydrateFromStorage } from "../../../app/hydrate";
import { buildSeed } from "../../../seed/buildSeed";
import {
  FIRST_STEP,
  NO_TOUR,
  QUIET_MS,
  closeTourDialog,
  continueTour,
  finishTour,
  hideTour,
  muteTour,
  openTourDialog,
  quietTour,
  setTourPlace,
  shouldOfferTour,
  showTour,
  showTourFinish,
  startTour,
} from "../tourSlice";

const place = { step: "buy-cart", startedAt: 5, itemId: "item-x", priceWas: 40, orderId: "order-x" };
const tourOf = (store: ReturnType<typeof setupStore>) => store.getState().tour;

describe("the saved tour", () => {
  it("starts with nothing", () => {
    expect(NO_TOUR).toEqual({ place: null, isDone: false, isMuted: false, quietSince: null });
    expect(tourOf(setupStore())).toEqual(NO_TOUR);
  });

  it("startTour: a new place at the first step, and the quiet is over", () => {
    const store = setupStore();
    store.dispatch(setTourPlace(place));
    store.dispatch(quietTour({ at: 7 }));
    store.dispatch(startTour({ at: 9 }));
    expect(FIRST_STEP).toBe("intro-sides");
    expect(tourOf(store)).toEqual({ ...NO_TOUR, place: { step: FIRST_STEP, startedAt: 9 } });
  });

  it("continueTour clears the quiet and keeps the place", () => {
    const store = setupStore();
    store.dispatch(setTourPlace(place));
    store.dispatch(quietTour({ at: 7 }));
    store.dispatch(continueTour());
    expect(tourOf(store)).toEqual({ ...NO_TOUR, place });
  });

  it("finishTour: done, and no place; starting again keeps it done", () => {
    const store = setupStore();
    store.dispatch(setTourPlace(place));
    store.dispatch(finishTour());
    expect(tourOf(store)).toEqual({ ...NO_TOUR, isDone: true });
    store.dispatch(startTour({ at: 9 }));
    expect(tourOf(store).isDone).toBe(true);
  });

  it("quietTour and muteTour keep the place", () => {
    const store = setupStore();
    store.dispatch(setTourPlace(place));
    store.dispatch(quietTour({ at: 7 }));
    expect(tourOf(store)).toEqual({ ...NO_TOUR, place, quietSince: 7 });
    store.dispatch(muteTour());
    expect(tourOf(store)).toEqual({ place, isDone: false, isMuted: true, quietSince: 7 });
  });

  it("resetDemoData drops the place and the quiet, and keeps done and muted", () => {
    const store = setupStore();
    store.dispatch(finishTour());
    store.dispatch(muteTour());
    store.dispatch(setTourPlace(place));
    store.dispatch(quietTour({ at: 7 }));
    store.dispatch(resetDemoData(10));
    expect(tourOf(store)).toEqual({ ...NO_TOUR, isDone: true, isMuted: true });
  });

  it("another tab's save brings its tour", () => {
    const store = setupStore();
    const tour = { place, isDone: true, isMuted: false, quietSince: 3 };
    store.dispatch(hydrateFromStorage({ ...buildSeed(0), tour }));
    expect(tourOf(store)).toEqual(tour);
  });
});

describe("the tab's tour view", () => {
  const viewOf = (store: ReturnType<typeof setupStore>) => store.getState().tourView;

  it("opens and closes the dialog, and shows, finishes and hides the tour", () => {
    const store = setupStore();
    expect(viewOf(store)).toEqual({ dialog: null, mode: "off" });
    store.dispatch(openTourDialog("visit"));
    expect(viewOf(store).dialog).toBe("visit");
    store.dispatch(openTourDialog("button"));
    expect(viewOf(store).dialog).toBe("button");
    store.dispatch(closeTourDialog());
    expect(viewOf(store).dialog).toBeNull();
    store.dispatch(showTour());
    expect(viewOf(store).mode).toBe("running");
    store.dispatch(showTourFinish());
    expect(viewOf(store).mode).toBe("finished");
    store.dispatch(hideTour());
    expect(viewOf(store).mode).toBe("off");
  });

  it("resetDemoData closes everything", () => {
    const store = setupStore();
    store.dispatch(openTourDialog("button"));
    store.dispatch(showTour());
    store.dispatch(resetDemoData(10));
    expect(viewOf(store)).toEqual({ dialog: null, mode: "off" });
  });
});

describe("shouldOfferTour", () => {
  it("offers it until it's done or muted", () => {
    expect(shouldOfferTour(NO_TOUR, 0)).toBe(true);
    expect(shouldOfferTour({ ...NO_TOUR, isDone: true }, 0)).toBe(false);
    expect(shouldOfferTour({ ...NO_TOUR, isMuted: true }, 0)).toBe(false);
  });

  it("waits an hour after Later or Exit", () => {
    const quiet = { ...NO_TOUR, quietSince: 1_000 };
    expect(QUIET_MS).toBe(3_600_000);
    expect(shouldOfferTour(quiet, 1_000 + 3_599_999)).toBe(false);
    expect(shouldOfferTour(quiet, 1_000 + 3_600_000)).toBe(true);
  });
});
