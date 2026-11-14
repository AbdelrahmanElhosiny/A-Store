import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  addItemToCart as addItemToCartAction,
  setCartQuantity as setCartQuantityAction,
} from "../../features/cartActions";
import { CartRow, joinCart } from "../../features/cart";
import {
  selectCart,
  selectItemsById,
  selectShopItems,
} from "../../features/selectors";
import { Item } from "../../features/types";

const useBuy = () => {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectShopItems);
  const itemsById = useAppSelector(selectItemsById);
  const cart = useAppSelector(selectCart);

  //------------------
  // definers
  //------------------
  // cart lines joined with their items (skips items the seller removed)
  const cartRows: CartRow[] = joinCart(cart, itemsById);

  //------------------
  // Handlers
  //------------------
  const addItemToCart = (item: Item) => {
    dispatch(addItemToCartAction(item));
  };

  const setCartQuantity = (itemId: string, quantity: number) => {
    dispatch(setCartQuantityAction(itemId, quantity));
  };

  return {
    items,
    cart,
    cartRows,
    addItemToCart,
    setCartQuantity,
  };
};

export type { CartRow };
export default useBuy;
