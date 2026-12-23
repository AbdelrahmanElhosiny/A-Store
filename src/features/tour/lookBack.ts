import { reachableTrail } from "./reach";
import type { TourStepId } from "./stepIds";
import { TOUR_STEPS, TourContext, TourStep } from "./steps";

// Looking back at the steps before the one the visitor is on. Only what the
// card shows: the place in the tour stays where it is.

const indexOf = (id: TourStepId) => TOUR_STEPS.findIndex((step) => step.id === id);

export const isBefore = (id: TourStepId, other: TourStepId): boolean => indexOf(id) < indexOf(other);

// The tour passed over it, as it couldn't be done
const wasPassedOver = (step: TourStep, c: TourContext) => step.isImpossible?.(c) === true && !step.isDone?.(c);

export const stepBefore = (id: TourStepId, c: TourContext): TourStep | null =>
  TOUR_STEPS.slice(0, indexOf(id)).reverse().find((step) => !wasPassedOver(step, c)) ?? null;

// The next one still before `real`, null when that's `real` itself
export const stepAfter = (id: TourStepId, real: TourStepId, c: TourContext): TourStep | null =>
  TOUR_STEPS.slice(indexOf(id) + 1, indexOf(real)).find((step) => !wasPassedOver(step, c)) ?? null;

// The page that shows it best, null for none
export const pageToSee = (step: TourStep, c: TourContext): string | null =>
  step.seenFrom ? step.seenFrom(c) : step.page?.(c) ?? null;

// The step as something to look at: nothing in it can be pressed or filled in
export const asLook = ({ id, part, title, text, page, account, trail }: TourStep, c: TourContext, canLight: boolean): TourStep => {
  const lit = canLight ? reachableTrail({ id, part, kind: "look", title, text, page, account, trail }, c) : [];
  return { id, part, kind: "look", title, text, trail: () => lit };
};

// For the card's blocks: which of its part's steps this is, from 1
export const stepInPart = ({ id, part }: TourStep): { at: number; of: number } => {
  const steps = TOUR_STEPS.filter((step) => step.part === part);
  return { at: steps.findIndex((step) => step.id === id) + 1, of: steps.length };
};
