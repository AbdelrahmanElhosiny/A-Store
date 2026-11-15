import { v4 as uuid } from "uuid";
import type { AppThunk } from "../app/store";
import { REPLY_TEXT_MAX, REPLY_TEXT_MIN, REVIEW_TEXT_MAX, canReviewShipment, isValidStars } from "./reviews";
import { reviewAdded, reviewEdited, reviewReplied } from "./reviewsSlice";
import {
  selectActiveBuyer,
  selectActiveStore,
  selectAllOrders,
  selectReviewForLine,
  selectReviews,
} from "./selectors";
import { Review } from "./types";

// Writing, editing and answering reviews. Each thunk checks who is signed in
// and the review's state, and returns null or false with nothing dispatched
// when a check fails (a stale page, another tab, a bad value).

const isValidText = (text: string) => text.length <= REVIEW_TEXT_MAX;

// The signed-in buyer's review of one item in one of their delivered
// shipments: one per item per shipment, 1 to 5 whole stars, trimmed text of
// up to 500 characters
export const submitReview =
  (args: {
    orderId: string;
    shipmentId: string;
    itemId: string;
    stars: number;
    text: string;
  }): AppThunk<Review | null> =>
  (dispatch, getState) => {
    const now = Date.now();
    const state = getState();
    const buyer = selectActiveBuyer(state);
    if (!buyer) return null;
    const order = selectAllOrders(state).find((o) => o.id === args.orderId && o.buyerId === buyer.id);
    const shipment = order?.shipments.find((s) => s.id === args.shipmentId);
    if (!order || !shipment || !shipment.lines.some(({ itemId }) => itemId === args.itemId)) return null;
    if (!canReviewShipment(shipment, now)) return null;
    if (selectReviewForLine(state, shipment.id, args.itemId)) return null;
    const text = args.text.trim();
    if (!isValidStars(args.stars) || !isValidText(text)) return null;

    const review: Review = {
      id: `rev-${uuid()}`,
      itemId: args.itemId,
      storeId: shipment.storeId,
      orderId: order.id,
      shipmentId: shipment.id,
      buyerId: buyer.id,
      authorName: buyer.name,
      stars: args.stars,
      text,
      createdAt: now,
    };
    dispatch(reviewAdded(review));
    return review;
  };

// The author changes their own review, until the store replies
export const editReview =
  (args: { reviewId: string; stars: number; text: string }): AppThunk<boolean> =>
  (dispatch, getState) => {
    const state = getState();
    const buyer = selectActiveBuyer(state);
    const review = selectReviews(state).find(({ id }) => id === args.reviewId);
    if (!buyer || !review || review.buyerId !== buyer.id || review.reply) return false;
    const text = args.text.trim();
    if (!isValidStars(args.stars) || !isValidText(text)) return false;
    dispatch(reviewEdited({ id: review.id, stars: args.stars, text, at: Date.now() }));
    return true;
  };

// The store's one public reply, 2 to 500 characters after trimming. It
// can't be edited, and it locks the review.
export const replyToReview =
  (args: { reviewId: string; text: string }): AppThunk<boolean> =>
  (dispatch, getState) => {
    const state = getState();
    const store = selectActiveStore(state);
    const review = selectReviews(state).find(({ id }) => id === args.reviewId);
    if (!store || !review || review.storeId !== store.id || review.reply) return false;
    const text = args.text.trim();
    if (text.length < REPLY_TEXT_MIN || text.length > REPLY_TEXT_MAX) return false;
    dispatch(reviewReplied({ id: review.id, text, at: Date.now() }));
    return true;
  };
