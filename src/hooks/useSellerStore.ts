import { useAppSelector } from "../app/hooks";
import { selectActiveStore, selectShipmentsForStore } from "../features/selectors";
import type { StoreShipment } from "../features/sellerOrders";
import { Store } from "../features/types";

// The signed-in seller's store. Seller pages sit inside RequireSeller, so
// there always is one; a page outside it is a bug.
export const useSellerStore = (): Store => {
  const store = useAppSelector(selectActiveStore);
  if (!store) throw new Error("useSellerStore needs a signed-in seller (RequireSeller)");
  return store;
};

// that store's shipments with their orders, newest first: all a seller
// page may read of the orders
export const useStoreShipments = (): StoreShipment[] => {
  const store = useSellerStore();
  return useAppSelector((state) => selectShipmentsForStore(state, store.id));
};
