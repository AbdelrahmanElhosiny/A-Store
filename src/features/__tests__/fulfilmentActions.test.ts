import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore } from "../../app/store";
import {
  cancelShipmentAndRestock,
  deliverShipment,
  restockLinesOf,
  packShipment,
  runAutoShip,
  shipShipment,
} from "../fulfilmentActions";
import { removeItem, updateItem } from "../itemSlice";
import { addOrder } from "../ordersSlice";
import { logOut } from "../sessionSlice";
import { effectiveStatus } from "../shipmentStatus";
import { Shipment } from "../types";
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
