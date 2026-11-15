import { effectiveStatus } from "./shipmentStatus";
import { OrderLine, RatingSummary, Review, Shipment } from "./types";

// Ratings and who may review. Pure: the caller passes `now`.

export const REVIEW_TEXT_MAX = 500;
export const REPLY_TEXT_MIN = 2;
export const REPLY_TEXT_MAX = 500;

export const NO_RATING: RatingSummary = { average: 0, count: 0 };

// the average to one decimal; { 0, 0 } when there are none
export const summarizeRatings = (reviews: Review[]): RatingSummary => {
  if (reviews.length === 0) return { ...NO_RATING };
  const total = reviews.reduce((sum, { stars }) => sum + stars, 0);
  return { average: Math.round((total / reviews.length) * 10) / 10, count: reviews.length };
};

const reviewsLabel = (count: number) => `${count} ${count === 1 ? "review" : "reviews"}`;

// "4.5 out of 5 (2 reviews)"
export const ratingText = ({ average, count }: RatingSummary): string =>
  count === 0 ? "No reviews yet" : `${average.toFixed(1)} out of 5 (${reviewsLabel(count)})`;

// the short form's label: "Rated 4.3 out of 5 from 3 reviews"
export const ratingLabel = ({ average, count }: RatingSummary): string =>
  count === 0 ? "No reviews yet" : `Rated ${average.toFixed(1)} out of 5 from ${reviewsLabel(count)}`;

// Once it has arrived; a return asked for or made doesn't take the review away
export const canReviewShipment = (s: Shipment, now: number): boolean => {
  const status = effectiveStatus(s, now);
  return status === "delivered" || status === "return-requested" || status === "returned";
};

// A line's review: the one for its shipment and item (every variant shares it)
export const reviewForLine = (reviews: Review[], shipmentId: string, itemId: string): Review | null =>
  reviews.find((review) => review.shipmentId === shipmentId && review.itemId === itemId) ?? null;

// a review covers the item, so it shows on the item's first line only
export const isFirstLineOfItem = (lines: OrderLine[], index: number): boolean =>
  lines.findIndex(({ itemId }) => itemId === lines[index]?.itemId) === index;

// whole stars, 1 to 5
export const isValidStars = (stars: number): boolean =>
  Number.isInteger(stars) && stars >= 1 && stars <= 5;
