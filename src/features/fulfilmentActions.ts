import type { AppThunk, RootState } from "../app/store";
import { CarrierName, autoShipStep } from "./fulfilment";
import {
  ShipmentRef,
  approveReturn,
  autoShipApply,
  cancelShipment,
  declineReturn,
  markDelivered,
  markPacked,
  markShipped,
  RestockLine,
} from "./ordersSlice";
import { selectActiveStore, selectShipmentsForStore } from "./selectors";
import { effectiveStatus } from "./shipmentStatus";
import { isTourShipment } from "./tour/tourShipment";
import { Shipment, ShipmentStatus } from "./types";

// The only way the seller centre moves a shipment. Each thunk reads the
// clock, then checks that the shipment is the signed-in seller's and that
// it is (as read now) where the move starts. false: nothing was dispatched
// (another store's shipment, or it moved on: Auto-ship, a stale page).

const ownShipment = (state: RootState, { orderId, shipmentId }: ShipmentRef): Shipment | null => {
  const store = selectActiveStore(state);
  if (!store) return null;
  return (
    selectShipmentsForStore(state, store.id).find(
      ({ order, shipment }) => order.id === orderId && shipment.id === shipmentId,
    )?.shipment ?? null
  );
};

const canMove = (state: RootState, ref: ShipmentRef, from: ShipmentStatus[], now: number) => {
  const shipment = ownShipment(state, ref);
  return shipment && from.includes(effectiveStatus(shipment, now)) ? shipment : null;
};

export const packShipment =
  (ref: ShipmentRef): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    if (!canMove(getState(), ref, ["placed"], at)) return false;
    dispatch(markPacked({ ...ref, at }));
    return true;
  };

export const shipShipment =
  (ref: ShipmentRef, carrier: CarrierName, trackingNo: string): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    if (!canMove(getState(), ref, ["packed"], at)) return false;
    dispatch(markShipped({ ...ref, at, carrier, trackingNo }));
    return true;
  };

// only while it's on its way: once deliverAt passes, the clock delivered it
export const deliverShipment =
  (ref: ShipmentRef): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    if (!canMove(getState(), ref, ["shipped"], at)) return false;
    dispatch(markDelivered({ ...ref, at }));
    return true;
  };

// The lines a cancel or an approved return puts back in stock. The variant
// label travels with them: itemSlice's restock checks it against the item.
export const restockLinesOf = (shipment: Shipment): RestockLine[] =>
  shipment.lines.map(({ itemId, variantId, variantLabel, quantity }) => {
    if (!variantId) return { itemId, quantity };
    return variantLabel === undefined
      ? { itemId, variantId, quantity }
      : { itemId, variantId, variantLabel, quantity };
  });

// Before it ships. The same action puts the lines back in stock
// (itemSlice), so this check is what keeps a restock to once.
export const cancelShipmentAndRestock =
  (ref: ShipmentRef): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    const shipment = canMove(getState(), ref, ["placed", "packed"], at);
    if (!shipment) return false;
    dispatch(cancelShipment({ ...ref, at, lines: restockLinesOf(shipment), by: "seller" }));
    return true;
  };

// The buyer asked to return it: the stock goes back (itemSlice), once.
export const approveShipmentReturn =
  (ref: ShipmentRef): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    const shipment = canMove(getState(), ref, ["return-requested"], at);
    if (!shipment) return false;
    dispatch(approveReturn({ ...ref, at, lines: restockLinesOf(shipment) }));
    return true;
  };

// the seller's reason, as the decline dialog checks it
export const DECLINE_NOTE_MIN = 5;
export const DECLINE_NOTE_MAX = 200;

// No: it stays delivered, and the buyer reads the (trimmed) note
export const declineShipmentReturn =
  (ref: ShipmentRef, note: string): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    const trimmed = note.trim();
    if (trimmed.length < DECLINE_NOTE_MIN || trimmed.length > DECLINE_NOTE_MAX) return false;
    if (!canMove(getState(), ref, ["return-requested"], at)) return false;
    dispatch(declineReturn({ ...ref, at, note: trimmed }));
    return true;
  };

// One Auto-ship tick: the signed-in seller's store (in either mode) is left
// for them to ship by hand, and so is the saved tour's shipment (or it would
// ship before the visitor does). Returns how many shipments moved.
export const runAutoShip =
  (now: number, random?: () => number): AppThunk<number> =>
  (dispatch, getState) => {
    const state = getState();
    const { place } = state.tour;
    const isHeld = ({ orderId, shipmentId }: ShipmentRef) => {
      if (!place) return false;
      const order = state.orders.find(({ id }) => id === orderId)!;
      const shipment = order.shipments.find(({ id }) => id === shipmentId)!;
      return isTourShipment(place, order, shipment);
    };
    const changes = autoShipStep(
      state.orders,
      state.stores,
      selectActiveStore(state)?.id ?? null,
      now,
      random,
    ).filter((change) => !isHeld(change));
    if (changes.length > 0) dispatch(autoShipApply(changes));
    return changes.length;
  };
