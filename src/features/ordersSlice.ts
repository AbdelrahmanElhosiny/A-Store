import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import resetDemoData from "../app/resetDemoData";
import { hydrateFromStorage } from "../app/hydrate";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import type { AutoShipChange, CarrierName } from "./fulfilment";
import { reviewAdded } from "./reviewsSlice";
import { DELIVER_AFTER_MS } from "./shipmentStatus";
import { Order, ReturnReasonId, Shipment, ShipmentStatus } from "./types";

// one store's part of one order
export type ShipmentRef = { orderId: string; shipmentId: string };

// what a cancel puts back on the shelf (itemSlice listens for it)
export interface RestockLine {
  itemId: string;
  variantId?: string;
  // the variant as ordered ("Large / Black"): an id that now means another
  // variant isn't restocked
  variantLabel?: string;
  quantity: number;
}

// The shipment, if it's in one of `from`. Anything else leaves the state
// alone, so a move that lost a race (Auto-ship, a stale page) is a no-op.
const findShipment = (
  orders: Order[],
  { orderId, shipmentId }: ShipmentRef,
  from: ShipmentStatus[],
): Shipment | undefined => {
  const shipment = orders
    .find(({ id }) => id === orderId)
    ?.shipments.find(({ id }) => id === shipmentId);
  return shipment && from.includes(shipment.status) ? shipment : undefined;
};

const ordersSlice = createSlice({
  name: "orders",
  initialState: initialSeed.orders,
  reducers: {
    // addOrder: built by the placeOrder thunk (orderActions.ts)
    addOrder: (state, action: PayloadAction<Order>) => {
      state.push(action.payload);
    },

    // The status moves below are dispatched only by the thunks in
    // fulfilmentActions.ts, which check the seller's store first. The time
    // comes in the payload: reducers never read the clock.

    // placed -> packed
    markPacked: (state, { payload }: PayloadAction<ShipmentRef & { at: number }>) => {
      const shipment = findShipment(state, payload, ["placed"]);
      if (!shipment) return;
      shipment.status = "packed";
      shipment.history.push({ status: "packed", at: payload.at });
    },

    // packed -> shipped; it arrives DELIVER_AFTER_MS later
    markShipped: (
      state,
      { payload }: PayloadAction<ShipmentRef & { at: number; carrier: CarrierName; trackingNo: string }>,
    ) => {
      const shipment = findShipment(state, payload, ["packed"]);
      if (!shipment) return;
      shipment.status = "shipped";
      shipment.history.push({ status: "shipped", at: payload.at });
      shipment.carrier = payload.carrier;
      shipment.trackingNo = payload.trackingNo;
      shipment.deliverAt = payload.at + DELIVER_AFTER_MS;
    },

    // shipped -> delivered, at the earlier of now and the time it was due
    markDelivered: (state, { payload }: PayloadAction<ShipmentRef & { at: number }>) => {
      const shipment = findShipment(state, payload, ["shipped"]);
      if (!shipment) return;
      shipment.status = "delivered";
      shipment.history.push({
        status: "delivered",
        at: Math.min(payload.at, shipment.deliverAt ?? payload.at),
      });
    },

    // placed or packed -> cancelled, by the seller or (before it ships) the
    // buyer; itemSlice puts `lines` back in stock
    cancelShipment: (
      state,
      {
        payload,
      }: PayloadAction<ShipmentRef & { at: number; lines: RestockLine[]; by?: "buyer" | "seller" }>,
    ) => {
      const shipment = findShipment(state, payload, ["placed", "packed"]);
      if (!shipment) return;
      shipment.status = "cancelled";
      shipment.history.push(
        payload.by ? { status: "cancelled", at: payload.at, by: payload.by } : { status: "cancelled", at: payload.at },
      );
    },

    // delivered -> return-requested: the buyer's one request. A parcel the
    // clock delivered (still stored as shipped) first gets its delivery
    // event, at deliverAt. The return window is the thunk's check
    // (buyerOrderActions.ts).
    markReturnRequested: (
      state,
      { payload }: PayloadAction<ShipmentRef & { at: number; reason: ReturnReasonId; note?: string }>,
    ) => {
      const shipment = findShipment(state, payload, ["delivered", "shipped"]);
      if (!shipment || shipment.returnRequest) return;
      if (shipment.status === "shipped") {
        if (shipment.deliverAt === undefined || shipment.deliverAt > payload.at) return;
        shipment.history.push({ status: "delivered", at: shipment.deliverAt });
      }
      shipment.status = "return-requested";
      shipment.history.push({ status: "return-requested", at: payload.at, by: "buyer" });
      shipment.returnRequest =
        payload.note === undefined
          ? { reason: payload.reason, at: payload.at }
          : { reason: payload.reason, note: payload.note, at: payload.at };
    },

    // return-requested -> returned; itemSlice puts `lines` back in stock
    approveReturn: (
      state,
      { payload }: PayloadAction<ShipmentRef & { at: number; lines: RestockLine[] }>,
    ) => {
      const shipment = findShipment(state, payload, ["return-requested"]);
      if (!shipment) return;
      shipment.status = "returned";
      shipment.history.push({ status: "returned", at: payload.at, by: "seller" });
    },

    // return-requested -> delivered again, with the seller's note. The
    // request stays, so the buyer can't ask twice.
    declineReturn: (state, { payload }: PayloadAction<ShipmentRef & { at: number; note: string }>) => {
      const shipment = findShipment(state, payload, ["return-requested"]);
      if (!shipment?.returnRequest) return;
      shipment.status = "delivered";
      shipment.history.push({ status: "delivered", at: payload.at, by: "seller" });
      shipment.returnRequest.declinedAt = payload.at;
      shipment.returnRequest.declineNote = payload.note;
    },

    // Auto-ship's moves; each applies only while the shipment is still at `from`
    autoShipApply: (state, { payload }: PayloadAction<AutoShipChange[]>) => {
      payload.forEach((change) => {
        const shipment = findShipment(state, change, [change.from]);
        if (!shipment || change.events.length === 0) return;
        shipment.history.push(...change.events);
        shipment.status = change.events[change.events.length - 1].status;
        if (change.carrier) shipment.carrier = change.carrier;
        if (change.trackingNo) shipment.trackingNo = change.trackingNo;
        if (change.deliverAt !== undefined) shipment.deliverAt = change.deliverAt;
      });
    },
  },
  extraReducers: (builder) => {
    builder.addCase(resetDemoData, (_, { payload }) => buildSeed(payload.now).orders);
    builder.addCase(hydrateFromStorage, (_, { payload }) => payload.orders);
    // A review covers every line of its item in the shipment (each variant).
    // The reviews slice is the source of truth; reviewId is the future
    // backend's link, and a line that already has one keeps it.
    builder.addCase(reviewAdded, (state, { payload }) => {
      const lines = state
        .find(({ id }) => id === payload.orderId)
        ?.shipments.find(({ id }) => id === payload.shipmentId)
        ?.lines.filter(({ itemId }) => itemId === payload.itemId);
      if (!lines?.length || lines.some(({ reviewId }) => reviewId !== undefined)) return;
      lines.forEach((line) => {
        line.reviewId = payload.id;
      });
    });
  },
});

export const {
  addOrder,
  markPacked,
  markShipped,
  markDelivered,
  cancelShipment,
  markReturnRequested,
  approveReturn,
  declineReturn,
  autoShipApply,
} = ordersSlice.actions;
export default ordersSlice.reducer;
