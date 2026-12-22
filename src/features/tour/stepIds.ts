// The tour's step ids, in order. On their own because the saved data's check
// (app/persist.ts) is in the first download, and the texts must not be.
export const TOUR_STEP_IDS = [
  "intro-sides", "intro-order", "intro-plan",
  // 1. Open shop
  "to-seller", "pick-store", "todo", "open-products", "add-product", "product-text",
  "product-price", "product-picture", "product-save", "change-price",
  // 2. Go shopping
  "to-shop", "log-in", "search", "open-product", "save-product", "add-to-cart",
  "open-cart", "check-out", "address-payment", "place-order", "follow-order",
  // 3. Ship it
  "ship-to-seller", "new-order", "pack", "ship",
  // 4. While it travels
  "see-sale", "sales", "open-customers", "customer", "open-settings", "settings",
  // 5. It arrives
  "arrive-to-shop", "open-order", "arrive", "review", "ask-return",
  // 6. Wrap up
  "return-to-seller", "return-came", "approve-return",
] as const;

export type TourStepId = (typeof TOUR_STEP_IDS)[number];

export const isTourStepId = (id: string): id is TourStepId =>
  (TOUR_STEP_IDS as readonly string[]).includes(id);
