import type { TourContext, TourStep } from "./steps";

// A step's button can be on the screen and still not work, or lead back to
// where it was. What the card says and lights then, until it's put right. The
// page shows it: these markers are only there while something is wrong.

export type TourProblem = Pick<TourStep, "title" | "text"> & Partial<Pick<TourStep, "trail">>;

// The results are there and the product isn't among them: a category still
// chosen, or another name. Searching again clears the page's other filters.
export const searchProblem = ({ hasMarker, place, item }: TourContext): TourProblem | null => {
  if (!hasMarker("search-results") || hasMarker(`product-card:${place.itemId}`)) return null;
  // phones have no list of categories
  const check = hasMarker("search-scope") ? "choose All categories and check the name" : "check the name";
  return {
    title: "It isn't in these results",
    text: () => `In the search box, ${check}: ${item?.name}. Then search again.`,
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
    };
  }
  if (hasMarker("checkout-payment")) {
    return {
      title: "Pay another way",
      text: () => "The bank declined that card, so nothing was ordered. Pick Cash on delivery or another card, or press Add a card.",
      trail: () => ["checkout-payment", "checkout-form"],
    };
  }
  return null;
};
