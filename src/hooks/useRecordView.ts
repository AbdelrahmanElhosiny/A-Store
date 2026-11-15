import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { recordView } from "../features/accountsSlice";
import { selectActiveBuyer } from "../features/selectors";

// Records a product view for the signed-in buyer (guests aren't tracked).
// Runs when the item or the buyer changes; recording the item that is already
// first changes nothing, so a repeat doesn't cause a save.
const useRecordView = (itemId: string | null) => {
  const dispatch = useAppDispatch();
  const buyerId = useAppSelector((state) => selectActiveBuyer(state)?.id) ?? null;
  useEffect(() => {
    if (buyerId && itemId) dispatch(recordView({ buyerId, itemId }));
  }, [dispatch, buyerId, itemId]);
};

export default useRecordView;
