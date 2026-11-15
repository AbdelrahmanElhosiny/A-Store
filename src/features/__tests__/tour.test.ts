import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import { tourProgress } from "../tour";
import { Order, SessionState, Shipment } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const ORDER_PAGE = "/account/orders/order-A-10014";

// T: Ahmed's Kids' digital watch from Tick & Tock, placed a second into the tour
const tourOrder = (shipment: Partial<Shipment> = {}, changes: Partial<Order> = {}) =>
  liveOrder(NOW + 1_000, [shipment], { id: "order-A-10014", ...changes });

const shipped: Partial<Shipment> = {
  status: "shipped",
  deliverAt: NOW + 30_000,
  history: [
    { status: "placed", at: NOW + 1_000 },
    { status: "packed", at: NOW + 1_500 },
    { status: "shipped", at: NOW + 2_000 },
  ],
};

const stateWith = (
  orders: Order[] = [],
  session: Partial<SessionState> = {},
) => {
  const seed = buildSeed(NOW);
  return {
    session: { ...seed.session, tour: { status: "active" as const, startedAt: NOW }, ...session },
    orders: [...seed.orders, ...orders],
  };
};

const doneOf = (progress: ReturnType<typeof tourProgress>) =>
  Object.fromEntries(progress!.steps.map(({ id, done }) => [id, done]));

describe("tourProgress", () => {
  it("no active tour, no progress", () => {
    expect(tourProgress(stateWith([tourOrder()], { tour: undefined }), "/", NOW)).toBeNull();
    expect(tourProgress(stateWith([tourOrder()], { tour: { status: "done" } }), "/", NOW)).toBeNull();
  });

  it("before buying", () => {
    const progress = tourProgress(stateWith(), "/", NOW)!;
    expect(progress.current).toBe("buy");
    expect(progress.steps.map(({ id }) => id)).toEqual(["buy", "switch", "ship", "back", "arrive"]);
    expect(progress.steps[0].link).toEqual({ to: "/store/tick-tock", label: "Go to Tick & Tock" });
    expect(progress.steps.some(({ done }) => done)).toBe(false);
    expect(progress).toMatchObject({ orderId: null, orderNumber: null, isComplete: false });
  });

  it("orders from before the tour don't count", () => {
    const state = stateWith();
    expect(state.orders.find(({ number }) => number === "A-10013")?.shipments.map(({ storeId }) => storeId)).toContain(
      "store-tick-tock",
    );
    expect(doneOf(tourProgress(state, "/", NOW)).buy).toBe(false);
  });

  it("buying a Tick & Tock item", () => {
    const progress = tourProgress(stateWith([tourOrder()], { buyerId: "acc-ahmed" }), "/", NOW)!;
    expect(doneOf(progress).buy).toBe(true);
    expect(progress).toMatchObject({ orderId: "order-A-10014", orderNumber: "A-10014", current: "switch" });
    const ship = progress.steps.find(({ id }) => id === "ship")!;
    expect(ship.hint).toBe("Open A-10014, choose Mark packed, then Mark shipped.");
    expect(ship.link).toEqual({ to: "/seller/orders/order-A-10014", label: "Open A-10014" });
  });

  it("any buyer counts; a cancelled order doesn't", () => {
    const omar = tourOrder({}, { buyerId: "acc-omar" });
    expect(doneOf(tourProgress(stateWith([omar]), "/", NOW)).buy).toBe(true);
    const cancelled = tourOrder({ status: "cancelled" });
    expect(doneOf(tourProgress(stateWith([cancelled]), "/", NOW)).buy).toBe(false);
  });

  it("switch needs Tick & Tock on a seller page", () => {
    const at = (sellerId: string, pathname: string) =>
      doneOf(tourProgress(stateWith([tourOrder()], { sellerId }), pathname, NOW)).switch;
    expect(at("acc-mona", "/")).toBe(false);
    expect(at("acc-mona", "/seller")).toBe(true);
    expect(at("acc-karim", "/seller")).toBe(false);
    // no order yet: being on the seller page must not tick Buy
    const early = tourProgress(stateWith([], { sellerId: "acc-mona" }), "/seller", NOW)!;
    expect(doneOf(early)).toMatchObject({ buy: false, switch: false });
    expect(early.current).toBe("buy");
  });

  it("ship counts however the order was shipped", () => {
    const progress = tourProgress(stateWith([tourOrder(shipped)]), "/", NOW)!;
    expect(doneOf(progress)).toMatchObject({ buy: true, switch: true, ship: true });
    expect(progress.current).toBe("back");
  });

  it("back needs the order's buyer in buyer mode", () => {
    const ahmed = tourProgress(stateWith([tourOrder(shipped)], { buyerId: "acc-ahmed" }), "/account/orders", NOW)!;
    expect(doneOf(ahmed).back).toBe(true);
    expect(ahmed.current).toBe("arrive");
    const nour = tourProgress(stateWith([tourOrder(shipped)], { buyerId: "acc-nour" }), "/account/orders", NOW)!;
    expect(doneOf(nour).back).toBe(false);
  });

  it("arrive needs the delivery and the order page", () => {
    const state = stateWith([tourOrder(shipped)], { buyerId: "acc-ahmed" });
    expect(doneOf(tourProgress(state, ORDER_PAGE, NOW + 29_999)).arrive).toBe(false);
    const arrived = tourProgress(state, ORDER_PAGE, NOW + 30_000)!;
    expect(doneOf(arrived).arrive).toBe(true);
    expect(arrived).toMatchObject({ isComplete: true, current: null });
    expect(arrived.steps.every(({ done }) => done)).toBe(true);
  });
});
