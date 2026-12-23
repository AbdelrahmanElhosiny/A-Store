import type { RootState } from "../../app/store";
import { selectAllOrders } from "../selectors";
import type { Item, Order, Shipment, TourPlace } from "../types";
import { TourStepId, knownStepId } from "./stepIds";
import { TOUR_STEPS, TourContext, TourSide, TourStep, TourWorld, isInTourCart } from "./steps";
import { TOUR_BUYER_ID, TOUR_SELLER_ID, TOUR_STORE_ID, isTourShipment } from "./tourShipment";

// Where the visitor is in the tour, worked out from the app's state: the
// spec's "Never stuck" rules. Pure: the caller passes the time.

// -----------------
// The tour's product and order
// -----------------
// The one the place names. When that's cancelled, or none is named yet: the
// newest that qualifies, so a visitor who bought it again carries on with that.
export const findTourOrder = (
  state: RootState,
  place: TourPlace,
): { order: Order; shipment: Shipment } | null => {
  const live = selectAllOrders(state)
    .flatMap((order) => order.shipments.map((shipment) => ({ order, shipment })))
    .filter(({ shipment }) => shipment.status !== "cancelled");
  const find = (from: TourPlace) =>
    live.find(({ order, shipment }) => isTourShipment(from, order, shipment));
  return find(place) ?? find({ ...place, orderId: undefined }) ?? null;
};

// It must be for sale until it's ordered; after that it may sell out or be
// archived. Until the place names it: the newest one added since the start.
export const findTourItem = (state: RootState, place: TourPlace): Item | null => {
  const isForSale = (item: Item) => item.status === "active" && item.stockNum > 0;
  if (place.itemId) {
    const item = state.items.find(({ id }) => id === place.itemId);
    return item && (isForSale(item) || findTourOrder(state, place)) ? item : null;
  }
  return (
    state.items
      .filter((item) => item.storeId === TOUR_STORE_ID && item.createdAt >= place.startedAt && isForSale(item))
      .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  );
};

// What the steps read. Its place has the product's and order's ids as soon
// as they exist, and is the one passed in when there's nothing to add.
export const tourContext = (saved: TourPlace, world: TourWorld): TourContext => {
  let place = saved;
  const item = findTourItem(world.state, place);
  if (item && !place.itemId) place = { ...place, itemId: item.id, priceWas: item.price };
  const found = findTourOrder(world.state, place);
  if (found && place.orderId !== found.order.id) place = { ...place, orderId: found.order.id };
  return { ...world, place, item, order: found?.order ?? null, shipment: found?.shipment ?? null };
};

// -----------------
// The rules
// -----------------
export interface Settled {
  place: TourPlace | null; // null: finished
  notice: "product-gone" | "cart-gone" | "order-gone" | null;
  account: TourSide | null; // the wrong one is signed in
}

const FINISHED: Settled = { place: null, notice: null, account: null };

type Need = NonNullable<TourStep["needs"]>;

// -1 for a step this version doesn't know
const indexOf = (id: string) => TOUR_STEPS.findIndex((step) => step.id === knownStepId(id));

// A cart line whose product can't be bought is no use: the product is what's
// missing then.
const missingNeed = ({ needs }: TourStep, c: TourContext): Need | null => {
  if (!needs) return null;
  if (needs === "order") return c.order ? null : "order";
  if (!c.item) return "item";
  return needs === "cart" && !isInTourCart(c) ? "cart" : null;
};

// back to the step that makes what's missing, forgetting what's gone
const goBack = (need: Need, place: TourPlace): { place: TourPlace; notice: Settled["notice"] } => {
  const { startedAt, itemId, priceWas } = place;
  switch (need) {
    case "item": return { place: { step: "open-products", startedAt }, notice: "product-gone" };
    case "cart": return { place: { ...place, step: "add-to-cart" }, notice: "cart-gone" };
    case "order": return { place: { step: "search", startedAt, itemId, priceWas }, notice: "order-gone" };
  }
};

// where being signed out is what the step is about
const SIGN_IN_STEPS: TourStepId[] = ["pick-store", "log-in"];

const wrongAccount = ({ id, account }: TourStep, { session }: RootState): TourSide | null => {
  if (!account) return null;
  const [signedIn, wanted] =
    account === "seller" ? [session.sellerId, TOUR_SELLER_ID] : [session.buyerId, TOUR_BUYER_ID];
  if (signedIn === wanted || (signedIn === null && SIGN_IN_STEPS.includes(id))) return null;
  return account;
};

// From one step on: past what's done or can't be done any more, back when
// something is gone, then the account. The last notice is the one that
// counts: it's why the visitor is on this step. The cap is a safety net, so
// two rules that disagree can never hang the page.
const settleFrom = (from: number, start: TourPlace, world: TourWorld): Settled => {
  let index = from;
  let place = start;
  let notice: Settled["notice"] = null;
  for (let turn = 0; turn < TOUR_STEPS.length * 2; turn += 1) {
    const step = TOUR_STEPS[index];
    if (!step) return FINISHED;
    const c = tourContext(place, world);
    place = c.place;
    const need = missingNeed(step, c);
    const back = step.backTo?.(c);
    if (step.isDone?.(c) || step.isImpossible?.(c)) index += 1;
    else if (back) index = indexOf(back);
    else if (need) {
      ({ place, notice } = goBack(need, place));
      index = indexOf(place.step);
    } else break;
  }
  const step = TOUR_STEPS[index];
  if (!step) return FINISHED;
  return {
    place: place.step === step.id ? place : { ...place, step: step.id },
    notice,
    account: wrongAccount(step, world.state),
  };
};

// an unknown step starts again from the first
export const settleTour = (place: TourPlace, world: TourWorld): Settled =>
  settleFrom(Math.max(indexOf(place.step), 0), place, world);

// Next and Skip. Nothing after the return request makes sense without one,
// so skipping it finishes the tour.
export const nextPlace = (place: TourPlace, world: TourWorld): Settled => {
  if (place.step === "ask-return" && !tourContext(place, world).shipment?.returnRequest) return FINISHED;
  return settleFrom(indexOf(place.step) + 1, place, world);
};
