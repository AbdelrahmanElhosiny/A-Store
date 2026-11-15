import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore } from "../../app/store";
import resetDemoData from "../../app/resetDemoData";
import { buildSeed } from "../../seed/buildSeed";
import { editReview, replyToReview, submitReview } from "../reviewActions";
import { canReviewShipment, ratingLabel, ratingText, summarizeRatings } from "../reviews";
import { liveOrder } from "../../test/sellerState";
import { reviewAdded } from "../reviewsSlice";
import { selectRatingsByItem, selectRatingsByStore, selectReviewForLine, selectReviewsForItem } from "../selectors";

const NOW = Date.UTC(2026, 10, 13, 12);
const CASE = "item-ps-clear-phone-case";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

// the seed at NOW, with a buyer and a seller signed in (or nobody)
const makeStore = (buyerId: string | null = "acc-ahmed", sellerId: string | null = null) => {
  const seed = buildSeed(NOW);
  return setupStore({ ...seed, session: { ...seed.session, buyerId, sellerId } });
};
type TestStore = ReturnType<typeof makeStore>;
const orderOf = (store: TestStore, number: string) =>
  store.getState().orders.find((o) => o.number === number)!;
const caseArgs = (changes: Partial<Parameters<typeof submitReview>[0]> = {}) => ({
  orderId: "order-A-10004",
  shipmentId: "ship-A-10004-ps",
  itemId: CASE,
  stars: 4,
  text: " Fits well ",
  ...changes,
});

describe("ratings", () => {
  it("seed ratings", () => {
    const state = makeStore().getState();
    expect(selectRatingsByStore(state)).toEqual({
      "store-tick-tock": { average: 4.5, count: 2 },
      "store-carry-co": { average: 4.3, count: 3 },
      "store-pocket-signal": { average: 3, count: 1 },
      "store-hearth-lane": { average: 3.5, count: 2 },
    });
    expect(ratingText(selectRatingsByStore(state)["store-carry-co"])).toBe("4.3 out of 5 (3 reviews)");
    expect(ratingText({ average: 0, count: 0 })).toBe("No reviews yet");
    expect(ratingText({ average: 5, count: 1 })).toBe("5.0 out of 5 (1 review)");
    expect(ratingLabel({ average: 4.3, count: 3 })).toBe("Rated 4.3 out of 5 from 3 reviews");
    expect(ratingLabel({ average: 5, count: 1 })).toBe("Rated 5.0 out of 5 from 1 review");
    expect(summarizeRatings([])).toEqual({ average: 0, count: 0 });

    const byItem = selectRatingsByItem(state);
    expect(Object.keys(byItem)).toHaveLength(8);
    expect(byItem["item-tt-field-watch-38-mm"]).toEqual({ average: 5, count: 1 });
    expect(byItem["item-tt-smart-watch"]).toBeUndefined();
  });

  it("reviews for an item, newest first, and a line's review", () => {
    const store = makeStore();
    const seeded = store.getState().reviews.find(({ id }) => id === "rev-A-10001-tt-1")!;
    // another shipment's review of the same watch, a day later
    store.dispatch(reviewAdded({ ...seeded, id: "rev-later", shipmentId: "ship-x", createdAt: seeded.createdAt + 86_400_000 }));
    // a second review of the same line is ignored
    store.dispatch(reviewAdded({ ...seeded, id: "rev-twice" }));
    expect(selectReviewsForItem(store.getState(), "item-tt-field-watch-38-mm").map(({ id }) => id)).toEqual([
      "rev-later",
      "rev-A-10001-tt-1",
    ]);
    expect(selectRatingsByItem(store.getState())["item-tt-field-watch-38-mm"]).toEqual({ average: 5, count: 2 });

    expect(store.dispatch(submitReview(caseArgs()))).not.toBeNull();
    expect(selectReviewForLine(store.getState(), "ship-A-10004-ps", CASE)?.text).toBe("Fits well");
    expect(selectReviewForLine(store.getState(), "ship-A-10004-cc", "item-cc-leather-wallet")?.id).toBe(
      "rev-A-10004-cc-1",
    );
    expect(selectReviewForLine(store.getState(), "ship-A-10010-hl", "item-hl-cast-iron-skillet-26-cm")).toBeNull();
  });
});

describe("who can review", () => {
  it("delivered, return-requested and returned shipments", () => {
    const shipped = liveOrder(NOW - 60_000, [
      { status: "shipped", deliverAt: NOW - 1000 },
      { status: "shipped", deliverAt: NOW + 1000 },
      { status: "return-requested" },
      { status: "returned" },
      { status: "packed" },
      { status: "cancelled" },
    ]).shipments;
    expect(shipped.map((s) => canReviewShipment(s, NOW))).toEqual([true, false, true, true, false, false]);
  });

  it("one review covers every variant of the item in the shipment", () => {
    const seed = buildSeed(NOW);
    const order = liveOrder(NOW - 60_000, [{ status: "delivered" }], { id: "o1" });
    const watch = order.shipments[0].lines[0];
    order.shipments[0].lines = [
      { ...watch, variantId: "v1", variantLabel: "Black" },
      { ...watch, variantId: "v2", variantLabel: "Tan" },
      { ...watch, itemId: "item-tt-smart-watch", name: "Smart watch" },
    ];
    const store = setupStore({
      ...seed,
      orders: [...seed.orders, order],
      session: { ...seed.session, buyerId: "acc-ahmed" },
    });
    const review = store.dispatch(
      submitReview({ orderId: "o1", shipmentId: order.shipments[0].id, itemId: watch.itemId, stars: 5, text: "" }),
    )!;
    const lines = store.getState().orders.find(({ id }) => id === "o1")!.shipments[0].lines;
    expect(lines.map(({ reviewId }) => reviewId)).toEqual([review.id, review.id, undefined]);
  });
});

describe("review thunks", () => {
  it("submit a review", () => {
    const store = makeStore();
    const review = store.dispatch(submitReview(caseArgs()));
    expect(review).toMatchObject({
      authorName: "Ahmed",
      text: "Fits well",
      stars: 4,
      itemId: CASE,
      storeId: "store-pocket-signal",
      orderId: "order-A-10004",
      shipmentId: "ship-A-10004-ps",
      buyerId: "acc-ahmed",
      createdAt: NOW,
    });
    expect(review!.id).toMatch(/^rev-/);
    expect(review!.reply).toBeUndefined();
    expect(store.getState().reviews).toContainEqual(review);
    const line = orderOf(store, "A-10004").shipments.find(({ id }) => id === "ship-A-10004-ps")!.lines[0];
    expect(line.variantId).toBe(`${CASE}-v2`);
    expect(line.reviewId).toBe(review!.id);

    const before = store.getState();
    expect(store.dispatch(submitReview(caseArgs({ stars: 5 })))).toBeNull();
    expect(store.getState()).toBe(before);
  });

  it("only delivered lines of your own orders", () => {
    const store = makeStore();
    const before = store.getState();
    const skillet = orderOf(store, "A-10010");
    expect(
      store.dispatch(
        submitReview({
          orderId: skillet.id,
          shipmentId: skillet.shipments[0].id,
          itemId: "item-hl-cast-iron-skillet-26-cm",
          stars: 5,
          text: "",
        }),
      ),
    ).toBeNull();
    expect(
      store.dispatch(
        submitReview({
          orderId: "order-A-10003",
          shipmentId: "ship-A-10003-ps",
          itemId: "item-ps-wireless-earbuds",
          stars: 5,
          text: "",
        }),
      ),
    ).toBeNull();
    [0, 6, 2.5].forEach((stars) => expect(store.dispatch(submitReview(caseArgs({ stars })))).toBeNull());
    expect(store.dispatch(submitReview(caseArgs({ text: "x".repeat(501) })))).toBeNull();
    // an item that isn't in the shipment
    expect(store.dispatch(submitReview(caseArgs({ itemId: "item-cc-leather-wallet" })))).toBeNull();
    expect(store.getState()).toBe(before);

    const nobody = makeStore(null);
    const nobodyBefore = nobody.getState();
    expect(nobody.dispatch(submitReview(caseArgs()))).toBeNull();
    expect(nobody.getState()).toBe(nobodyBefore);

    // 500 characters after trimming is fine
    expect(store.dispatch(submitReview(caseArgs({ text: ` ${"x".repeat(500)} ` })))?.text).toHaveLength(500);
  });

  it("a reply locks the review", () => {
    const store = makeStore("acc-ahmed", "acc-karim");
    expect(store.dispatch(replyToReview({ reviewId: "rev-A-10007-cc-1", text: " Thanks! " }))).toBe(true);
    const replied = store.getState().reviews.find(({ id }) => id === "rev-A-10007-cc-1")!;
    expect(replied.reply).toEqual({ text: "Thanks!", at: NOW });
    expect(store.dispatch(replyToReview({ reviewId: "rev-A-10007-cc-1", text: "Again" }))).toBe(false);

    expect(store.dispatch(editReview({ reviewId: "rev-A-10007-cc-1", stars: 4, text: "" }))).toBe(false);
    expect(store.dispatch(editReview({ reviewId: "rev-A-10004-cc-1", stars: 3, text: " Thinner now " }))).toBe(true);
    expect(store.getState().reviews.find(({ id }) => id === "rev-A-10004-cc-1")).toMatchObject({
      stars: 3,
      text: "Thinner now",
      editedAt: NOW,
    });
    expect(store.dispatch(editReview({ reviewId: "rev-A-10004-cc-1", stars: 7, text: "" }))).toBe(false);

    const mona = makeStore("acc-omar", "acc-mona");
    const monaBefore = mona.getState();
    expect(mona.dispatch(replyToReview({ reviewId: "rev-A-10007-cc-1", text: "Thanks!" }))).toBe(false);
    expect(mona.dispatch(editReview({ reviewId: "rev-A-10004-cc-1", stars: 1, text: "" }))).toBe(false);
    expect(mona.getState()).toBe(monaBefore);

    // a reply is 2 to 500 characters after trimming
    const karim = makeStore(null, "acc-karim");
    expect(karim.dispatch(replyToReview({ reviewId: "rev-A-10004-cc-1", text: " x " }))).toBe(false);
    expect(karim.dispatch(replyToReview({ reviewId: "rev-A-10004-cc-1", text: "y".repeat(501) }))).toBe(false);
    expect(karim.dispatch(replyToReview({ reviewId: "rev-gone", text: "Thanks!" }))).toBe(false);
  });

  it("reset brings the seed reviews back", () => {
    const store = makeStore();
    store.dispatch(submitReview(caseArgs()));
    store.dispatch(resetDemoData(5));
    expect(store.getState().reviews).toEqual(buildSeed(5).reviews);
    expect(store.getState().orders).toEqual(buildSeed(5).orders);
  });
});
