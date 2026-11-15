import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import resetDemoData from "../app/resetDemoData";
import { buildSeed, initialSeed } from "../seed/buildSeed";
import type { AutoShipChange, CarrierName } from "./fulfilment";
import { DELIVER_AFTER_MS } from "./shipmentStatus";
import { Order, Shipment, ShipmentStatus } from "./types";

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

    // placed or packed -> cancelled; itemSlice puts `lines` back in stock
    cancelShipment: (
      state,
      { payload }: PayloadAction<ShipmentRef & { at: number; lines: RestockLine[] }>,
    ) => {
      const shipment = findShipment(state, payload, ["placed", "packed"]);
      if (!shipment) return;
      shipment.status = "cancelled";
      shipment.history.push({ status: "cancelled", at: payload.at });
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
  },
});

export const {
  addOrder,
  markPacked,
  markShipped,
  markDelivered,
  cancelShipment,
  autoShipApply,
} = ordersSlice.actions;
export default ordersSlice.reducer;
