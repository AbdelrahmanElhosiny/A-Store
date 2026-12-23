import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useStore } from "react-redux";
import { useLocation } from "react-router-dom";
import { useAppDispatch } from "../../app/hooks";
import type { RootState } from "../../app/store";
import { Settled, nextPlace, settleTour, tourContext } from "../../features/tour/settle";
import { TOUR_STEPS, TourContext, TourSide, TourStep, TourWorld } from "../../features/tour/steps";
import { finishTour, setTourPlace, showTourFinish } from "../../features/tour/tourSlice";
import type { TourPlace } from "../../features/types";
import useNow from "../../hooks/useNow";
import { useHasMarker } from "./useLitTarget";

type Notice = NonNullable<Settled["notice"]>;

export interface CurrentStep {
  step: TourStep; // with its problem's texts and trail, while it has one
  context: TourContext;
  notice: Notice | null; // why the tour went back to this step
  account: TourSide | null; // the wrong one is signed in
  goOn: () => void; // on to the next step
  hasMarker: (name: string) => boolean;
}

const NO_MARKER = () => false;

// The step the visitor is on, moved on (and saved) as the site changes.
// Null once the tour has finished. `stayedAt`: the page they're on as far as
// the step goes, while they look back at others.
export const useTourStep = (saved: TourPlace, stayedAt?: string): CurrentStep | null => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  // the rules can depend on any part of it
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const { pathname } = useLocation();
  const hasMarker = useHasMarker();
  // some steps end with time, and some texts count down
  useNow(true);
  const [gone, setGone] = useState<{ notice: Notice; step: string } | null>(null);

  const world: TourWorld = {
    state,
    pathname: stayedAt ?? pathname,
    now: Date.now(),
    hasMarker: stayedAt === undefined ? hasMarker : NO_MARKER,
  };
  const settled = settleTour(saved, world);

  const apply = useCallback(({ place, notice }: Settled) => {
    if (!place) {
      dispatch(finishTour());
      dispatch(showTourFinish());
      return;
    }
    if (notice) setGone({ notice, step: place.step });
    if (place !== store.getState().tour.place) dispatch(setTourPlace(place));
  }, [dispatch, store]);

  useEffect(() => {
    if (settled.place !== saved) apply(settled);
  });

  const goOn = () => {
    const now = store.getState();
    if (now.tour.place) apply(nextPlace(now.tour.place, { ...world, state: now, now: Date.now() }));
  };

  const place = settled.place;
  const step = place && TOUR_STEPS.find(({ id }) => id === place.step);
  if (!place || !step) return null;
  const context = tourContext(place, world);
  return {
    step: { ...step, ...step.problem?.(context) },
    context,
    notice: settled.notice ?? (gone?.step === step.id ? gone.notice : null),
    account: settled.account,
    goOn,
    hasMarker,
  };
};
