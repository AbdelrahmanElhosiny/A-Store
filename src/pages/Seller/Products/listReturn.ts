import { Location } from "react-router-dom";
import { ROUTES } from "../../../constant/routes";

// The products list a seller opened the form from, filters and all, rides
// in the location state so saving goes back to it.
export interface FromList {
  from: string;
}

const isProductsList = (url: unknown): url is string =>
  typeof url === "string" &&
  (url === ROUTES.sellerProducts || url.startsWith(`${ROUTES.sellerProducts}?`));

// where the form goes back to: the list it came from, else the plain list
export const listReturnOf = (location: Location): string => {
  const from = (location.state as Partial<FromList> | null)?.from;
  return isProductsList(from) ? from : ROUTES.sellerProducts;
};
