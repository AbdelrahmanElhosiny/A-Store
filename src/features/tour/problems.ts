import { ROUTES } from "../../constant/routes";
import type { Item } from "../types";
import type { TourContext, TourStep } from "./steps";
import { TOUR_STORE_ID } from "./tourShipment";

// A step's button can be on the screen and still not work, or lead back to
// where it was. What the card says and lights then, until it's put right. The
// page shows it: these markers are only there while something is wrong.

export type TourProblem = Pick<TourStep, "title" | "text"> & Partial<Pick<TourStep, "trail" | "nextIs" | "form" | "isAway">>;

// The results are there and the product isn't among them: a category still
// chosen, or another name. Searching again clears the page's other filters.
export const searchProblem = ({ hasMarker, place, item }: TourContext): TourProblem | null => {
  if (!hasMarker("search-results") || hasMarker(`product-card:${place.itemId}`)) return null;
  // phones have no list of categories
  const check = hasMarker("search-scope") ? "choose All categories and check the name" : "check the name";
  return {
    title: "It isn't in these results",
    text: () => `In the search box, ${check}: ${item?.name}. Then search again.`,
    // the same search would find the same
    form: { id: () => "search", fields: () => ["query", "change"], fill: () => ({ query: item?.name ?? "" }) },
  };
};

// Only the part at fault is lit, so on a phone the card doesn't cover what to
// press. The button comes back by itself once it can work.
export const checkoutProblem = ({ hasMarker }: TourContext): TourProblem | null => {
  if (hasMarker("checkout-address")) {
    return {
      title: "Add an address",
      text: () => "There's no complete address to ship to. Press Add a new address, fill in the form, then press Add address.",
      trail: () => ["checkout-address", "checkout-form"],
      nextIs: () => "off",
    };
  }
  if (hasMarker("checkout-payment")) {
    return {
      title: "Pay another way",
      text: () => "The bank declined that card, so nothing was ordered. Pick Cash on delivery or another card, or press Add a card.",
      trail: () => ["checkout-payment", "checkout-form"],
      nextIs: () => "off",
    };
  }
  return null;
};

// The newest product saved as a draft since the tour began. The tour's own
// has to be for sale, so it doesn't count yet.
export const savedDraft = ({ state, place }: Pick<TourContext, "state" | "place">): Item | null =>
  state.items
    .filter(({ storeId, status, stockNum, createdAt }) =>
      storeId === TOUR_STORE_ID && status === "draft" && stockNum > 0 && createdAt >= place.startedAt)
    .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;

// Draft picked in the form, a draft saved, or the form left without saving
export const productProblem = (c: TourContext): TourProblem | null => {
  const isOnForm = c.pathname.toLowerCase().replace(/\/+$/, "") === ROUTES.sellerProductNew;
  if (isOnForm) {
    if (!c.hasMarker("product-draft")) return null;
    return {
      title: "Set it to Active",
      text: () => "Drafts aren't in the shop, so a shopper couldn't find it. Pick Active, or press Fill form.",
    };
  }
  const draft = savedDraft(c);
  if (draft) {
    return {
      title: "It's saved as a draft",
      text: () => `Shoppers can't see ${draft.name} yet. Press Make it active to put it in the shop.`,
      trail: () => [],
      form: undefined,
      nextIs: () => "make-active",
    };
  }
  return {
    title: "Fill in the product",
    text: () => "Nothing was saved, because the form was closed. Take me there opens a new one.",
    isAway: true,
  };
};

// A save the form refused, whatever the reason: it marks the fields itself
export const REFUSED = {
  title: "Something needs fixing",
  text: "The form marks it in red. Fix it, then press Save.",
};
