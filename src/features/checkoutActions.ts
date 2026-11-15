import type { AppThunk } from "../app/store";
import { paymentLabel } from "./cardUtils";
import { isUsablePayment } from "./checkout";
import { placeOrder } from "./orderActions";
import { selectActiveBuyer } from "./selectors";
import { Address, Order, PaymentMethod } from "./types";

const COD: PaymentMethod = { id: "cod", kind: "cod", isDefault: false };

export type CheckoutResult =
  | { ok: true; order: Order }
  | { ok: false; reason: "declined" | "unusable-payment" | "nothing-to-order" };

export const DECLINED_TITLE = "Card declined";
export const declinedText = (label: string) =>
  `The bank declined ${label}. Pick another payment method, then place the order again.`;

// What every Place order goes through. The payment is checked here, before
// Phase A's placeOrder: a missing or expired method, or the decline test
// card, dispatches nothing, so no order, no stock change, no cart change and
// no order number used up. placeOrder only ever sees { kind, label }.
export const submitOrder =
  (args: { shipTo: Address; paymentMethodId: string }): AppThunk<CheckoutResult> =>
  (dispatch, getState) => {
    const now = Date.now();
    const buyer = selectActiveBuyer(getState());
    // checkout's pickPayment offers cash on delivery even to an account
    // saved before every buyer had it, so it pays here too
    const method =
      buyer?.paymentMethods.find(({ id }) => id === args.paymentMethodId) ??
      (buyer && args.paymentMethodId === COD.id ? COD : undefined);
    if (!method || !isUsablePayment(method, now)) return { ok: false, reason: "unusable-payment" };
    if (method.declines) return { ok: false, reason: "declined" };
    const order = dispatch(
      placeOrder({
        shipTo: { ...args.shipTo },
        payment: { kind: method.kind, label: paymentLabel(method) },
      }),
    );
    return order ? { ok: true, order } : { ok: false, reason: "nothing-to-order" };
  };
