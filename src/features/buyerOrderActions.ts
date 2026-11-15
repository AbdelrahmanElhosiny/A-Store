import type { AppThunk, RootState } from "../app/store";
import { lineKey } from "./cart";
import { addItemToCart, setCartQuantity } from "./cartActions";
import { BuyAgainPlan, planBuyAgain } from "./buyAgain";
import { restockLinesOf } from "./fulfilmentActions";
import { ShipmentRef, cancelShipment, markReturnRequested } from "./ordersSlice";
import { canBuyerCancel, canRequestReturn } from "./returns";
import { selectActiveBuyer, selectAllOrders, selectCart, selectItemsById } from "./selectors";
import { effectiveStatus, orderSummaryStatus } from "./shipmentStatus";
import { Order, ReturnReasonId, Shipment } from "./types";

const RETURN_NOTE_MAX = 200;

// Buy again is offered once an order is over, or a shipment is no longer on its way
export const canBuyAgain = (o: Order, now: number): boolean => {
  const status = orderSummaryStatus(o, now);
  return status === "delivered" || status === "cancelled";
};

export const canBuyAgainShipment = (s: Shipment, now: number): boolean => {
  const status = effectiveStatus(s, now);
  return status !== "placed" && status !== "packed" && status !== "shipped";
};

// Puts the order's lines (or one shipment's) back in the signed-in buyer's
// cart at today's price and stock. null, with nothing dispatched: nobody is
// signed in, the order isn't theirs, or the shipment isn't in it.
export const buyAgain =
  (orderId: string, shipmentId?: string): AppThunk<BuyAgainPlan | null> =>
  (dispatch, getState) => {
    const state = getState();
    const buyer = selectActiveBuyer(state);
    if (!buyer) return null;
    const order = selectAllOrders(state).find((o) => o.id === orderId && o.buyerId === buyer.id);
    if (!order) return null;
    const shipments = shipmentId ? order.shipments.filter((s) => s.id === shipmentId) : order.shipments;
    if (shipmentId && shipments.length === 0) return null;

    const plan = planBuyAgain(
      shipments.flatMap((s) => s.lines),
      selectItemsById(state),
      selectCart(state),
    );
    plan.adds.forEach(({ item, variantId, target }) => {
      const quantityInCart = () =>
        selectCart(getState())
          .filter((line) => lineKey(line) === lineKey({ itemId: item.id, variantId }))
          .reduce((sum, line) => sum + line.quantity, 0);
      // a missing line starts at 1 (the plan has already checked the variant)
      if (quantityInCart() === 0) dispatch(addItemToCart(item, variantId));
      if (target > quantityInCart()) dispatch(setCartQuantity(item.id, target, variantId));
    });
    return plan;
  };

// The signed-in buyer's own shipment, or null
const ownShipment = (state: RootState, { orderId, shipmentId }: ShipmentRef): Shipment | null => {
  const buyer = selectActiveBuyer(state);
  if (!buyer) return null;
  return (
    selectAllOrders(state)
      .find((o) => o.id === orderId && o.buyerId === buyer.id)
      ?.shipments.find((s) => s.id === shipmentId) ?? null
  );
};

// Before it ships, the buyer cancels on their own: the seller's cancel, so
// the stock goes back the same way. false, with nothing dispatched: not
// theirs, or it has shipped since the page drew.
export const buyerCancelShipment =
  (ref: ShipmentRef): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    const shipment = ownShipment(getState(), ref);
    if (!shipment || !canBuyerCancel(shipment, at)) return false;
    dispatch(cancelShipment({ ...ref, at, lines: restockLinesOf(shipment), by: "buyer" }));
    return true;
  };

// The one return request for a delivered shipment, within its window. The
// note is trimmed, an empty one left out, and one over 200 characters refused.
export const requestShipmentReturn =
  (ref: ShipmentRef, request: { reason: ReturnReasonId; note: string }): AppThunk<boolean> =>
  (dispatch, getState) => {
    const at = Date.now();
    const shipment = ownShipment(getState(), ref);
    if (!shipment || !canRequestReturn(shipment, at)) return false;
    const note = request.note.trim();
    if (note.length > RETURN_NOTE_MAX) return false;
    dispatch(markReturnRequested({ ...ref, at, reason: request.reason, ...(note ? { note } : {}) }));
    return true;
  };
