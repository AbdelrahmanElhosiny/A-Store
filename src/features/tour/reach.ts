import { isSellerPath } from "../../constant/routes";
import { notificationsFor } from "../notifications";
import { selectActiveBuyer, selectActiveSeller, selectAllOrders, selectStores } from "../selectors";
import { PRODUCT_FILL } from "./fills";
import { TourContext, TourStep, isAt, productFields } from "./steps";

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

// Our values for a form's fields that are empty or wrong. All of them when
// none is, yet the form can't go on: the search found something else.
export const missingFill = (
  values: Record<string, unknown>,
  isReady: (fields: string[]) => boolean,
): Record<string, unknown> => {
  const missing = Object.entries(values).filter(([name]) => !isReady([name]));
  return missing.length > 0 ? Object.fromEntries(missing) : values;
};

// Our values for the product's fields that are empty or wrong, so what the
// visitor typed stays. Empty when none are.
export const missingProductFill = (
  c: TourContext,
  isReady: (fields: string[]) => boolean,
  hasPicture: boolean, // the picture too, though it's optional
): Record<string, unknown> => {
  const names = [...productFields(c), ...(hasPicture ? ["image"] : [])];
  const missing = names.filter((name) => !isReady([name]));
  return Object.fromEntries(Object.entries({ ...PRODUCT_FILL, status: "active" }).filter(([name]) => missing.includes(name)));
};
