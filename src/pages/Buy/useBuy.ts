import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { setCartQuantity as setCartQuantityAction } from "../../features/cartActions";
import { CartRow, joinCart } from "../../features/cart";
import { selectCart, selectItemsById } from "../../features/selectors";

// The cart page and checkout: the cart's lines joined with their items.
const useBuy = () => {
  const dispatch = useAppDispatch();
  const itemsById = useAppSelector(selectItemsById);
  const cart = useAppSelector(selectCart);

  // cart lines joined with their items (skips items the seller removed)
  const cartRows: CartRow[] = joinCart(cart, itemsById);

  // one line: the item, and its variant when it has one
  const setCartQuantity = (itemId: string, quantity: number, variantId?: string) => {
    dispatch(setCartQuantityAction(itemId, quantity, variantId));
  };

  return { cartRows, setCartQuantity };
};

export type { CartRow };
export default useBuy;
