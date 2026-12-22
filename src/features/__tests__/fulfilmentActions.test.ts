import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore } from "../../app/store";
import { buyerCancelShipment, requestShipmentReturn } from "../buyerOrderActions";
import {
  approveShipmentReturn,
  cancelShipmentAndRestock,
  declineShipmentReturn,
  deliverShipment,
  restockLinesOf,
  packShipment,
  runAutoShip,
  shipShipment,
} from "../fulfilmentActions";
import { removeItem, updateItem } from "../itemSlice";
import { addOrder } from "../ordersSlice";
import { logOut } from "../sessionSlice";
import { NO_TOUR, finishTour } from "../tour/tourSlice";
import { effectiveStatus } from "../shipmentStatus";
import { Order, Shipment, TourPlace } from "../types";
import { liveOrder, sellerState } from "../../test/sellerState";

const NOW = Date.UTC(2026, 10, 13, 12);
const KIDS = "Kids' digital watch";

const makeStore = () => setupStore(sellerState("acc-mona", NOW));
type TestStore = ReturnType<typeof makeStore>;

// a shipment's ref, from the order number and its store's id
const refOf = (store: TestStore, number: string, storeId = "store-tick-tock") => {
  const order = store.getState().orders.find((o) => o.number === number)!;
  return { orderId: order.id, shipmentId: order.shipments.find((s) => s.storeId === storeId)!.id };
};
const shipmentOf = (store: TestStore, ref: { orderId: string; shipmentId: string }) =>
  store.getState().orders.find((o) => o.id === ref.orderId)!.shipments.find((s) => s.id === ref.shipmentId)!;
const kids = (store: TestStore) => store.getState().items.find((item) => item.name === KIDS);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("status thunks", () => {
  it("packShipment moves A-10013 to packed", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    expect(store.dispatch(packShipment(A13))).toBe(true);
    expect(shipmentOf(store, A13).status).toBe("packed");
    expect(shipmentOf(store, A13).history.slice(-1)[0]).toEqual({ status: "packed", at: NOW });
  });

  it("a seller can't move another store's shipment", () => {
    const store = makeStore();
    const before = store.getState();
    const sling = refOf(store, "A-10011", "store-carry-co");
    expect(store.dispatch(packShipment(sling))).toBe(false);
    expect(store.dispatch(cancelShipmentAndRestock(sling))).toBe(false);
    expect(store.getState()).toBe(before);
  });

  it("nobody signed in moves nothing", () => {
    const store = setupStore(sellerState(null, NOW));
    expect(store.dispatch(packShipment(refOf(store, "A-10013")))).toBe(false);
  });

  it("cancelling restocks the lines", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    expect(kids(store)!.stockNum).toBe(30);
    expect(store.dispatch(cancelShipmentAndRestock(A13))).toBe(true);
    expect(shipmentOf(store, A13).status).toBe("cancelled");
    expect(kids(store)!.stockNum).toBe(32);
  });

  it("cancelling twice restocks once", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    store.dispatch(cancelShipmentAndRestock(A13));
    expect(store.dispatch(cancelShipmentAndRestock(A13))).toBe(false);
    expect(kids(store)!.stockNum).toBe(32);
  });

  it("cancel after shipped changes nothing", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    expect(store.dispatch(packShipment(A13))).toBe(true);
    expect(store.dispatch(shipShipment(A13, "Nile Express", "NE123456789"))).toBe(true);
    expect(store.dispatch(cancelShipmentAndRestock(A13))).toBe(false);
    expect(shipmentOf(store, A13).status).toBe("shipped");
    expect(kids(store)!.stockNum).toBe(30);
  });

  it("shipShipment needs a packed shipment", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    expect(store.dispatch(shipShipment(A13, "Nile Express", "NE123456789"))).toBe(false);
    expect(shipmentOf(store, A13).status).toBe("placed");
  });

  it("deliverShipment delivers a parcel on its way", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    store.dispatch(packShipment(A13));
    store.dispatch(shipShipment(A13, "Delta Post", "DP123456789"));
    vi.advanceTimersByTime(10_000);
    expect(store.dispatch(deliverShipment(A13))).toBe(true);
    expect(shipmentOf(store, A13).history.slice(-1)[0]).toEqual({ status: "delivered", at: NOW + 10_000 });
  });

  it("deliverShipment is refused once the timer delivered it", () => {
    const store = makeStore();
    const A13 = refOf(store, "A-10013");
    store.dispatch(packShipment(A13));
    store.dispatch(shipShipment(A13, "Nile Express", "NE123456789"));
    vi.advanceTimersByTime(30_000);
    expect(effectiveStatus(shipmentOf(store, A13), Date.now())).toBe("delivered");
    expect(store.dispatch(deliverShipment(A13))).toBe(false);
    expect(shipmentOf(store, A13).status).toBe("shipped");
  });

  it("restock skips a deleted item and refills an archived one", () => {
    const deleted = makeStore();
    deleted.dispatch(removeItem(kids(deleted)!.id));
    expect(deleted.dispatch(cancelShipmentAndRestock(refOf(deleted, "A-10013")))).toBe(true);
    expect(kids(deleted)).toBeUndefined();

    const archived = makeStore();
    archived.dispatch(updateItem({ ...kids(archived)!, status: "archived" }));
    expect(archived.dispatch(cancelShipmentAndRestock(refOf(archived, "A-10013")))).toBe(true);
    expect(kids(archived)).toMatchObject({ stockNum: 32, status: "archived" });
  });
});

describe("runAutoShip", () => {
  it("runAutoShip leaves the signed-in seller's new order alone", () => {
    const store = makeStore();
    const order = liveOrder(NOW - 50_000);
    store.dispatch(addOrder(order));
    const ref = { orderId: order.id, shipmentId: order.shipments[0].id };

    expect(store.dispatch(runAutoShip(NOW))).toBe(0);
    expect(shipmentOf(store, ref).status).toBe("placed");

    store.dispatch(logOut({ role: "seller" }));
    expect(store.dispatch(runAutoShip(NOW, () => 0))).toBe(1);
    expect(shipmentOf(store, ref)).toMatchObject({ status: "shipped", carrier: "Nile Express", trackingNo: "NE000000000" });
    expect(store.dispatch(runAutoShip(NOW))).toBe(0);
  });

  // The tour's order (a Tick & Tock watch and the other store's backpack) and
  // another new Tick & Tock order of a different item, all due
  const tourOrders = () => {
    const carryCo = {
      storeId: "store-carry-co",
      lines: [{ itemId: "item-cc-city-backpack", name: "City backpack", price: 65, quantity: 1 }],
    };
    const tours = liveOrder(NOW - 50_000, [{}, carryCo], { id: "order-tour" });
    const other = liveOrder(
      NOW - 50_000,
      [{ lines: [{ itemId: "item-other", name: "Other watch", price: 30, quantity: 1 }] }],
      { id: "order-other", number: "A-10015" },
    );
    return { tours, other };
  };
  const shipmentRef = (order: ReturnType<typeof liveOrder>, index = 0) => ({
    orderId: order.id,
    shipmentId: order.shipments[index].id,
  });
  const autoShipWith = (place: TourPlace | null) => {
    const seed = sellerState(null, NOW);
    const store = setupStore({ ...seed, tour: { ...NO_TOUR, place } });
    const { tours, other } = tourOrders();
    store.dispatch(addOrder(tours));
    store.dispatch(addOrder(other));
    const moved = store.dispatch(runAutoShip(NOW));
    const statuses = [shipmentRef(tours), shipmentRef(tours, 1), shipmentRef(other)].map(
      (ref) => shipmentOf(store, ref).status,
    );
    return { store, moved, statuses, tourRef: shipmentRef(tours) };
  };
  const place: TourPlace = {
    step: "intro-sides",
    startedAt: NOW - 60_000,
    itemId: "item-tt-kids-digital-watch",
  };

  it("Auto-ship never ships the saved tour's shipment, only that one", () => {
    const { store, moved, statuses, tourRef } = autoShipWith(place);
    expect(moved).toBe(2);
    expect(statuses).toEqual(["placed", "shipped", "shipped"]);
    expect(store.dispatch(runAutoShip(NOW + 60_000))).toBe(0);
    expect(shipmentOf(store, tourRef).status).toBe("placed");

    store.dispatch(finishTour());
    expect(store.dispatch(runAutoShip(NOW))).toBe(1);
    expect(shipmentOf(store, tourRef).status).toBe("shipped");
  });

  it("with no place, nothing is held back", () => {
    expect(autoShipWith(null).statuses).toEqual(["shipped", "shipped", "shipped"]);
  });

  it("a place without the product, or started after the order, holds nothing back", () => {
    expect(autoShipWith({ step: "intro-sides", startedAt: NOW - 60_000 }).moved).toBe(3);
    expect(autoShipWith({ ...place, startedAt: NOW - 40_000 }).moved).toBe(3);
  });

  // a later order of the tour's own product, by the same buyer unless changed
  const movedAfterAddingSameProduct = (tourPlace: TourPlace, changes: Partial<Order> = {}) => {
    const seed = sellerState(null, NOW);
    const store = setupStore({ ...seed, tour: { ...NO_TOUR, place: tourPlace } });
    const tours = liveOrder(NOW - 50_000, [{}], { id: "order-tour" });
    const again = liveOrder(NOW - 40_000, [{}], { id: "order-again", number: "A-10015", ...changes });
    store.dispatch(addOrder(tours));
    store.dispatch(addOrder(again));
    store.dispatch(runAutoShip(NOW + 60_000));
    return [shipmentRef(tours), shipmentRef(again)].map((ref) => shipmentOf(store, ref).status);
  };

  it("once the place names its order, another order of the product moves", () => {
    expect(movedAfterAddingSameProduct({ ...place, orderId: "order-tour" })).toEqual(["placed", "shipped"]);
  });

  it("before that, another buyer's order of the product moves", () => {
    expect(movedAfterAddingSameProduct(place, { buyerId: "acc-nour" })).toEqual(["placed", "shipped"]);
  });

  it("an order placed at the moment the tour started is the tour's", () => {
    expect(autoShipWith({ ...place, startedAt: NOW - 50_000 }).moved).toBe(2);
  });
});

describe("restockLinesOf", () => {
  it("keeps variantLabel for variant lines and omits it for plain lines", () => {
    const shipment = {
      lines: [
        { itemId: "a", quantity: 2 },
        { itemId: "b", variantId: "b-v1", variantLabel: "Large / Black", quantity: 1 },
        { itemId: "c", variantId: "c-v1", quantity: 3 },
      ],
    } as Shipment;
    const lines = restockLinesOf(shipment);
    expect(lines).toEqual([
      { itemId: "a", quantity: 2 },
      { itemId: "b", variantId: "b-v1", variantLabel: "Large / Black", quantity: 1 },
      { itemId: "c", variantId: "c-v1", quantity: 3 },
    ]);
    expect(lines[0]).not.toHaveProperty("variantId");
    expect(lines[0]).not.toHaveProperty("variantLabel");
    expect(lines[2]).not.toHaveProperty("variantLabel");
  });
});

describe("buyer cancels and returns", () => {
  const DAY = 86_400_000;
  // Karim (Carry Co.) in the seller centre, Ahmed shopping
  const bothState = (sellerId = "acc-karim", buyerId = "acc-ahmed") => {
    const state = sellerState(sellerId, NOW);
    return { ...state, session: { ...state.session!, buyerId } };
  };
  const makeBoth = (sellerId?: string, buyerId?: string) => setupStore(bothState(sellerId, buyerId));
  const stockOf = (store: TestStore, itemId: string) =>
    store.getState().items.find(({ id }) => id === itemId)!;
  const BACKPACK = "item-cc-city-backpack";
  const SKILLET = "item-hl-cast-iron-skillet-26-cm";

  it("buyer cancels a placed shipment", () => {
    const store = makeBoth();
    const A13 = refOf(store, "A-10013");
    expect(store.dispatch(buyerCancelShipment(A13))).toBe(true);
    expect(shipmentOf(store, A13).status).toBe("cancelled");
    expect(shipmentOf(store, A13).history.slice(-1)[0]).toEqual({ status: "cancelled", at: NOW, by: "buyer" });
    expect(kids(store)!.stockNum).toBe(32);
  });

  it("buyer cancels a packed shipment", () => {
    const store = makeBoth();
    const A10 = refOf(store, "A-10010", "store-hearth-lane");
    expect(stockOf(store, SKILLET).stockNum).toBe(11);
    expect(store.dispatch(buyerCancelShipment(A10))).toBe(true);
    expect(stockOf(store, SKILLET).stockNum).toBe(12);
  });

  it("a buyer can't cancel another's or a shipped one", () => {
    const store = makeBoth();
    const before = store.getState();
    expect(store.dispatch(buyerCancelShipment(refOf(store, "A-10012")))).toBe(false);
    expect(store.getState()).toBe(before);

    const nour = makeBoth("acc-karim", "acc-nour");
    const nourBefore = nour.getState();
    expect(nour.dispatch(buyerCancelShipment(refOf(nour, "A-10009")))).toBe(false);
    expect(nour.getState()).toBe(nourBefore);
  });

  it("return, then approve", () => {
    const store = makeBoth();
    const A7 = refOf(store, "A-10007", "store-carry-co");
    expect(store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: " Strap torn " }))).toBe(true);
    expect(shipmentOf(store, A7)).toMatchObject({
      status: "return-requested",
      returnRequest: { reason: "damaged", note: "Strap torn", at: NOW },
    });
    expect(stockOf(store, BACKPACK).stockNum).toBe(8);
    expect(store.dispatch(approveShipmentReturn(A7))).toBe(true);
    expect(shipmentOf(store, A7).status).toBe("returned");
    expect(stockOf(store, BACKPACK).stockNum).toBe(9);
  });

  it("an empty note is left out", () => {
    const store = makeBoth();
    const A7 = refOf(store, "A-10007", "store-carry-co");
    expect(store.dispatch(requestShipmentReturn(A7, { reason: "changed-mind", note: "   " }))).toBe(true);
    expect(shipmentOf(store, A7).returnRequest).toEqual({ reason: "changed-mind", at: NOW });
  });

  it("a note over 200 characters is refused, 200 is kept", () => {
    const store = makeBoth();
    const A7 = refOf(store, "A-10007", "store-carry-co");
    const before = store.getState();
    expect(store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: `  ${"x".repeat(201)} ` }))).toBe(false);
    expect(store.getState()).toBe(before);
    expect(store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: "x".repeat(200) }))).toBe(true);
  });

  it("approving twice restocks once", () => {
    const store = makeBoth();
    const A7 = refOf(store, "A-10007", "store-carry-co");
    store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: "" }));
    expect(store.dispatch(approveShipmentReturn(A7))).toBe(true);
    expect(store.dispatch(approveShipmentReturn(A7))).toBe(false);
    expect(stockOf(store, BACKPACK).stockNum).toBe(9);
  });

  it("a closed window or another buyer's order can't be returned", () => {
    const store = makeBoth();
    const before = store.getState();
    expect(store.dispatch(requestShipmentReturn(refOf(store, "A-10001"), { reason: "damaged", note: "" }))).toBe(false);
    expect(
      // Omar's, delivered 4 days ago
      store.dispatch(requestShipmentReturn(refOf(store, "A-10008"), { reason: "damaged", note: "" })),
    ).toBe(false);
    expect(store.getState()).toBe(before);
  });

  it("a returned variant goes back to its variant", () => {
    const order = liveOrder(NOW - 2 * DAY, [
      {
        storeId: "store-carry-co",
        status: "delivered",
        lines: [
          {
            itemId: "item-cc-canvas-tote",
            variantId: "item-cc-canvas-tote-v4",
            variantLabel: "Large / Black",
            name: "Canvas tote",
            price: 35,
            quantity: 2,
          },
        ],
        history: [
          { status: "placed", at: NOW - 2 * DAY },
          { status: "shipped", at: NOW - 2 * DAY + 1000 },
          { status: "delivered", at: NOW - DAY },
        ],
      },
    ]);
    const state = bothState();
    const store = setupStore({ ...state, orders: [...state.orders!, order] });
    const ref = { orderId: order.id, shipmentId: order.shipments[0].id };
    const tote = () => stockOf(store, "item-cc-canvas-tote");
    expect(tote().variants!.find(({ id }) => id === "item-cc-canvas-tote-v4")!.stockNum).toBe(3);
    expect(tote().stockNum).toBe(25);
    expect(store.dispatch(requestShipmentReturn(ref, { reason: "wrong-item", note: "" }))).toBe(true);
    expect(store.dispatch(approveShipmentReturn(ref))).toBe(true);
    expect(tote().variants!.find(({ id }) => id === "item-cc-canvas-tote-v4")!.stockNum).toBe(5);
    expect(tote().stockNum).toBe(27);
  });

  it("only the store approves", () => {
    const store = makeBoth("acc-mona");
    const A7 = refOf(store, "A-10007", "store-carry-co");
    store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: "" }));
    expect(store.dispatch(approveShipmentReturn(A7))).toBe(false);
    expect(store.dispatch(declineShipmentReturn(A7, "Worn, tags removed"))).toBe(false);
    expect(shipmentOf(store, A7).status).toBe("return-requested");
    expect(stockOf(store, BACKPACK).stockNum).toBe(8);
  });

  it("decline needs a note", () => {
    const store = makeBoth();
    const A7 = refOf(store, "A-10007", "store-carry-co");
    store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: "" }));
    expect(store.dispatch(declineShipmentReturn(A7, "no"))).toBe(false);
    expect(store.dispatch(declineShipmentReturn(A7, "  no   "))).toBe(false);
    expect(store.dispatch(declineShipmentReturn(A7, "x".repeat(201)))).toBe(false);
    expect(store.dispatch(declineShipmentReturn(A7, " Worn, tags removed "))).toBe(true);
    expect(shipmentOf(store, A7)).toMatchObject({
      status: "delivered",
      returnRequest: { declinedAt: NOW, declineNote: "Worn, tags removed" },
    });
    expect(store.dispatch(requestShipmentReturn(A7, { reason: "damaged", note: "" }))).toBe(false);
    expect(stockOf(store, BACKPACK).stockNum).toBe(8);
  });
});
