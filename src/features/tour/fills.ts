import { SEED_IMAGES } from "../../seed/images";
import type { ReturnReasonId } from "../types";

// What "Fill it in for me" puts in the forms, as the forms keep it (the
// product's numbers are text).

export const PRODUCT_FILL = {
  name: "Nile dress watch",
  description: "A slim dress watch with a leather strap, light enough to forget you're wearing it.",
  price: "89",
  stockNum: "12",
  image: SEED_IMAGES["minimal-quartz-watch"],
};

export const REVIEW_FILL = { stars: 5, text: "Light, slim and just as described." };

export const RETURN_FILL: { reason: ReturnReasonId; note: string } = { reason: "changed-mind", note: "" };

// $10 less, or half when that would leave little or nothing. In whole cents:
// the price field refuses more than 2 decimals. One cent has no half, and the
// same price again would change nothing: that goes up.
export const tourSalePrice = (price: number): number =>
  price <= 0.01 ? 1 : Math.round((price <= 20 ? price / 2 : price - 10) * 100) / 100;
