import { useMemo } from "react";
import { useAppSelector } from "../../app/hooks";
import { selectItemsForStore } from "../../features/selectors";
import { useSellerStore, useStoreShipments } from "../../hooks/useSellerStore";

// The sold-items page's data: the store's items (every status) and the lines
// of its shipments. The products table and form have their own pages now.
const useSell = () => {
  const store = useSellerStore();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  const shipments = useStoreShipments();
  const soldLines = useMemo(
    () => shipments.flatMap(({ shipment }) => shipment.lines),
    [shipments],
  );
  return { items, soldLines };
};

export default useSell;
