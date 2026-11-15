import { useNavigate } from "react-router-dom";
import { v4 as uuid } from "uuid";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { addNewItem } from "../../../features/itemSlice";
import { duplicateItem, nextSku } from "../../../features/products";
import { selectItemsForStore } from "../../../features/selectors";
import { Item } from "../../../features/types";
import useNotification from "../../../hooks/useNotification";
import { useSellerStore } from "../../../hooks/useSellerStore";

// Duplicate: a draft copy of one of the store's products, with the next
// SKU, then its edit page. Another store's item does nothing.
const useDuplicateProduct = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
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
    navigate(ROUTES.sellerProduct(copy.id));
    showNotification({ message: "Copy saved as a draft" });
  };
};

export default useDuplicateProduct;
