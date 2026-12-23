import { isSellerPath } from "../../constant/routes";
import { notificationsFor } from "../notifications";
import { selectActiveBuyer, selectActiveSeller, selectAllOrders, selectStores } from "../selectors";
import { TOUR_STEPS, TourContext, TourStep, isAt } from "./steps";

// What of a step can be used from where the visitor stands.

// Their names don't say which product or order they belong to, so they only
// count on the step's own page: the same button on another would be a dead end.
const PAGE_MARKERS = ["save-product", "add-to-cart", "mark-packed", "mark-shipped", "approve-return"];

// A step for an account happens on that account's side. Switching sides has
// no account, and starts from the other one.
export const isOnOtherSide = (step: TourStep, c: TourContext): boolean =>
  step.account !== undefined &&
  step.page !== undefined &&
  isSellerPath(step.page(c)) !== isSellerPath(c.pathname);

// The bell lists the newest messages only. Once enough others came after, the
// step's own isn't in it, and the bell would lead nowhere.
const isBellWithoutIt = (step: TourStep, c: TourContext): boolean => {
  const [first, ...messages] = step.trail(c);
  if (first !== "bell") return false;
  const { state, now } = c;
  const account = step.account === "seller" ? selectActiveSeller(state) : selectActiveBuyer(state);
  return account !== null &&
    !notificationsFor(account, selectAllOrders(state), selectStores(state), now).some(({ id }) =>
      messages.some((marker) => `notification:${id}`.startsWith(`${marker}:`)));
};

// Waiting for the page won't bring it: Take me there is offered at once
export const isOutOfReach = (step: TourStep, c: TourContext): boolean =>
  isOnOtherSide(step, c) || isBellWithoutIt(step, c);

// The step's trail, empty where nothing on it leads on
export const reachableTrail = (step: TourStep, c: TourContext): string[] => {
  const trail = step.trail(c);
  if (isOutOfReach(step, c)) return [];
  const needsPage = trail.some((name) => PAGE_MARKERS.includes(name));
  return needsPage && step.page && !isAt(c, step.page(c)) ? [] : trail;
};

// After a refused save: our values for the product's fields that are empty or
// wrong, null when none are. `isShown` leaves out fields the form doesn't have.
export const missingProductFill = (
  c: TourContext,
  isReady: (fields: string[]) => boolean,
  isShown: (marker: string) => boolean,
): Record<string, unknown> | null => {
  const missing = TOUR_STEPS.filter(({ id }) => id === "product-text" || id === "product-price")
    .filter((step) => step.trail(c).every(isShown))
    .flatMap(({ form }) =>
      Object.entries(form?.fill?.(c) ?? {}).filter(([name]) => !isReady([name])));
  return missing.length > 0 ? Object.fromEntries(missing) : null;
};
