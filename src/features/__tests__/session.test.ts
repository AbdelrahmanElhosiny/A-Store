import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import resetDemoData from "../../app/resetDemoData";
import { logInAs } from "../cartActions";
import { endTour, hideTourCard, logOut, showTourCard, startTour } from "../sessionSlice";

it("logOut seller keeps buyer", () => {
  const store = setupStore();
  store.dispatch(logInAs("buyer", "acc-ahmed"));
  store.dispatch(logInAs("seller", "acc-mona"));
  store.dispatch(logOut({ role: "seller" }));
  expect(store.getState().session).toMatchObject({ buyerId: "acc-ahmed", sellerId: null });
});

describe("the tour", () => {
  const tourOf = (store: ReturnType<typeof setupStore>) => store.getState().session.tour;

  it("startTour starts it at the given time", () => {
    const store = setupStore();
    store.dispatch(startTour({ at: 5 }));
    expect(tourOf(store)).toEqual({ status: "active", startedAt: 5 });
  });

  it("endTour: done when completed, otherwise gone", () => {
    const store = setupStore();
    store.dispatch(startTour({ at: 5 }));
    store.dispatch(endTour({ completed: true }));
    expect(tourOf(store)).toEqual({ status: "done" });
    store.dispatch(startTour({ at: 6 }));
    store.dispatch(endTour({ completed: false }));
    expect(tourOf(store)).toBeUndefined();
    expect("tour" in store.getState().session).toBe(false);
  });

  it("hideTourCard hides it; showTourCard brings back a hidden card but leaves an active tour", () => {
    const store = setupStore();
    store.dispatch(hideTourCard());
    expect(tourOf(store)).toEqual({ status: "hidden" });
    store.dispatch(showTourCard());
    expect(tourOf(store)).toBeUndefined();
    store.dispatch(startTour({ at: 5 }));
    store.dispatch(showTourCard());
    expect(tourOf(store)).toEqual({ status: "active", startedAt: 5 });
  });

  it("resetDemoData removes it", () => {
    const store = setupStore();
    store.dispatch(startTour({ at: 5 }));
    store.dispatch(resetDemoData(10));
    expect(tourOf(store)).toBeUndefined();
  });
});
