import type { AppThunk } from "../app/store";
import { toggleWishlist } from "./accountsSlice";
import { selectActiveBuyer } from "./selectors";

// Saves or unsaves an item for the signed-in buyer. A guest has no list:
// nothing is dispatched and the caller asks them to log in.
export const toggleSaved =
  (itemId: string): AppThunk<"added" | "removed" | "login"> =>
  (dispatch, getState) => {
    const buyer = selectActiveBuyer(getState());
    if (!buyer) return "login";
    const wasSaved = buyer.wishlist.includes(itemId);
    dispatch(toggleWishlist({ buyerId: buyer.id, itemId }));
    return wasSaved ? "removed" : "added";
  };
