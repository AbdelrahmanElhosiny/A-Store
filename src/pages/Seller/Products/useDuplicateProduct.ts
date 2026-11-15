import { useLocation, useNavigate } from "react-router-dom";
import { v4 as uuid } from "uuid";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { addNewItem } from "../../../features/itemSlice";
import { duplicateItem, nextSku } from "../../../features/products";
import { selectItemsForStore } from "../../../features/selectors";
import { Item } from "../../../features/types";
import useNotification from "../../../hooks/useNotification";
import { useSellerStore } from "../../../hooks/useSellerStore";
import { FromList, listReturnOf } from "./listReturn";

// Duplicate: a draft copy of one of the store's products, with the next
// SKU, then its edit page. Another store's item does nothing.
const useDuplicateProduct = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  // the copy's form goes back to the list: this one, or the one the form came from
  const location = useLocation();
  const fromList: FromList = {
    from: location.pathname === ROUTES.sellerProducts ? location.pathname + location.search : listReturnOf(location),
  };
  const { showNotification } = useNotification();
  const store = useSellerStore();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));

  return (item: Item) => {
    if (!items.some(({ id }) => id === item.id)) return;
    const copy = duplicateItem(item, {
      id: `item-${uuid()}`,
      sku: nextSku(store.logoLetter, items.map(({ sku }) => sku)),
      now: Date.now(),
    });
    dispatch(addNewItem(copy));
    navigate(ROUTES.sellerProduct(copy.id), { state: fromList });
    showNotification({ message: "Copy saved as a draft" });
  };
};

export default useDuplicateProduct;
