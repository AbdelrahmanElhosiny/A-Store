import { useEffect, useState } from "react";
import { Location, useLocation, useNavigate } from "react-router-dom";
import { asLook, isBefore, pageToSee, stepAfter, stepBefore } from "../../features/tour/lookBack";
import type { TourStepId } from "../../features/tour/stepIds";
import { TOUR_STEPS, TourContext, TourStep, isAt } from "../../features/tour/steps";
import type { TourPlace } from "../../features/types";
import { isAnyModalOpen } from "./markers";
import { isAnythingTyped } from "./tourForms";
import { CurrentStep, useTourStep } from "./useTourStep";

export interface ShownStep extends CurrentStep {
  isBack: boolean; // a step looked back at
  goBack: (() => void) | null; // Previous
  // Opens the page this step is on, null when it's open. For once all is
  // grey, so the page isn't seen to change.
  travel: (() => void) | null;
}

interface Look {
  step: TourStepId | null; // null: on the way back to the real step
  home: Location; // where the visitor was
  isHeld: boolean; // something there would be lost by leaving it
  trip: string | null; // the page to open
}

const urlOf = ({ pathname, search, hash }: Location) => pathname + search + hash;

// The step on the card: the one the visitor is on, or one before it that they
// look back at. That's never saved, and the real step doesn't notice: it's
// worked out as if they had stayed on its page.
export const useShownStep = (place: TourPlace): ShownStep | null => {
  const location = useLocation();
  const navigate = useNavigate();
  const [look, setLook] = useState<Look | null>(null);
  const real = useTourStep(place, look?.home.pathname);

  const realId = real?.step.id;
  // the tour can go back further than the step looked at, or finish
  const looked = look?.step && realId && isBefore(look.step, realId)
    ? TOUR_STEPS.find(({ id }) => id === look.step)
    : undefined;
  const isStale = Boolean(look?.step) && !looked;

  const comeBack = (from: Look) => {
    const home = urlOf(from.home);
    setLook(home === urlOf(location) ? null : { ...from, step: null, trip: home });
  };
  useEffect(() => {
    if (look && isStale) comeBack(look);
  });

  if (!real) return null;
  const context: TourContext = { ...real.context, pathname: location.pathname, hasMarker: real.hasMarker };

  const lookAt = (step: TourStep, from: Look) => {
    const page = from.isHeld ? null : pageToSee(step, context);
    const isThere = page === null || page === urlOf(location) || isAt(context, page);
    setLook({ ...from, step: step.id, trip: isThere ? null : page });
  };
  const travel = look?.trip
    ? () => {
        // in place of the page that's open, so the browser's Back isn't
        // filled with pages the visitor didn't open
        navigate(look.trip!, { replace: true, state: look.step ? null : look.home.state });
        setLook(look.step ? { ...look, trip: null } : null);
      }
    : null;

  if (look && looked) {
    const before = stepBefore(looked.id, context);
    const after = stepAfter(looked.id, real.step.id, context);
    const page = pageToSee(looked, context);
    // Over a dialog, or a page kept for what's typed in it, there's nothing
    // to light, unless this is the step's own page
    const canLight = !look.isHeld || (!isAnyModalOpen() && page !== null && isAt(context, page));
    return {
      ...real,
      step: asLook(looked, context, canLight),
      context,
      notice: null,
      account: null,
      isBack: true,
      goOn: () => (after ? lookAt(after, look) : comeBack(look)),
      goBack: before && (() => lookAt(before, look)),
      travel,
    };
  }

  const before = stepBefore(real.step.id, context);
  return {
    ...real,
    isBack: false,
    goBack: before && (() =>
      lookAt(before, { step: null, home: location, isHeld: isAnythingTyped() || isAnyModalOpen(), trip: null })),
    travel,
  };
};
