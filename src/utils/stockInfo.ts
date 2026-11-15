import { LOW_STOCK } from "../constant/stockConstant";

export type StockLevel = "out" | "low" | "ok";

// the stock chip on product cards and the product page, by the store's
// low-stock threshold (LOW_STOCK when it's not known)
const stockInfo = (
  stockNum: number,
  lowStockAt: number = LOW_STOCK,
): { label: string; level: StockLevel } => {
  if (stockNum <= 0) return { label: "Sold out", level: "out" };
  if (stockNum <= lowStockAt)
    return { label: `Only ${stockNum} left`, level: "low" };
  return { label: `${stockNum} in stock`, level: "ok" };
};

export default stockInfo;
