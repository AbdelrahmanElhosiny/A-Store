import { LOW_STOCK } from "../constant/stockConstant";

export type StockLevel = "out" | "low" | "ok";

// the stock chip on product cards and the product page
const stockInfo = (stockNum: number): { label: string; level: StockLevel } => {
  if (stockNum <= 0) return { label: "Sold out", level: "out" };
  if (stockNum <= LOW_STOCK)
    return { label: `Only ${stockNum} left`, level: "low" };
  return { label: `${stockNum} in stock`, level: "ok" };
};

export default stockInfo;
