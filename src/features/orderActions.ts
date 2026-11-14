import { v4 as uuid } from "uuid";
import type { AppThunk } from "../app/store";
import { lineKey } from "./cart";
import { setActiveCart } from "./cartActions";
import { decreaseStock } from "./itemSlice";
import { buildOrder, nextOrderNumber } from "./orderBuild";
import { addOrder } from "./ordersSlice";
import {
  selectActiveBuyer,
  selectCart,
  selectItemsById,
  selectStoresById,
} from "./selectors";
import { Address, Order } from "./types";

// Orders what the signed-in buyer's cart can (see buildOrder: active items,
// up to the stock), takes it off the shelf and out of the cart. A line that
// ordered anything leaves the cart, even if it ordered less than asked;
// lines that ordered nothing stay. Returns the order, or null for a guest
// or when nothing could be ordered.
export const placeOrder =
  (args: { shipTo: Address; payment: Order["payment"] }): AppThunk<Order | null> =>
  (dispatch, getState) => {
    const state = getState();
    const buyer = selectActiveBuyer(state);
    if (!buyer) return null;
    const cart = selectCart(state);

    const order = buildOrder({
      id: uuid(),
      number: nextOrderNumber(state.orders),
      buyerId: buyer.id,
      now: Date.now(),
      cart,
      itemsById: selectItemsById(state),
      storesById: selectStoresById(state),
      ...args,
    });
    const lines = order.shipments.flatMap(({ lines }) => lines);
    if (lines.length === 0) return null;

    dispatch(addOrder(order));
    dispatch(
      decreaseStock(
        lines.map(({ itemId, variantId, quantity }) => ({
          itemId,
          variantId,
          quantity,
        })),
      ),
    );
    const ordered = new Set(lines.map(lineKey));
    dispatch(setActiveCart(cart.filter((line) => !ordered.has(lineKey(line)))));
    return order;
  };
