import { lineKey } from "./cart";
import { findVariant, hasVariants } from "./variants";
import { CartLine, Item, OrderLine } from "./types";

export type BuyAgainSkipReason =
  | "unavailable"
  | "sold-out"
  | "option-gone"
  | "pick-option"
  | "in-cart";

export const BUY_AGAIN_SKIP_TEXT: Record<BuyAgainSkipReason, string> = {
  unavailable: "no longer sold",
  "sold-out": "sold out",
  "option-gone": "that option is gone",
  "pick-option": "pick an option on its page",
  "in-cart": "your cart already has all in stock",
};

export interface BuyAgainAdd {
  item: Item;
  variantId?: string;
  add: number;
  target: number; // cart quantity afterwards
}

export interface BuyAgainPlan {
  adds: BuyAgainAdd[];
  capped: { name: string; added: number; ordered: number }[];
  skipped: { name: string; reason: BuyAgainSkipReason }[];
  units: number;
  priceChanged: boolean;
}

// What putting an order's lines back in the cart would do, at today's items:
// each line is added up to the stock, and what can't be is left out with a
// reason. Pure; the cart isn't touched.
export const planBuyAgain = (
  lines: OrderLine[],
  itemsById: Record<string, Item>,
  cart: CartLine[],
): BuyAgainPlan => {
  const plan: BuyAgainPlan = { adds: [], capped: [], skipped: [], units: 0, priceChanged: false };
  // quantities in the cart, counting lines already planned
  const inCart = new Map<string, number>();
  cart.forEach((line) => inCart.set(lineKey(line), (inCart.get(lineKey(line)) ?? 0) + line.quantity));

  lines.forEach((line) => {
    const name = line.variantLabel ? `${line.name}, ${line.variantLabel}` : line.name;
    const skip = (reason: BuyAgainSkipReason) => plan.skipped.push({ name, reason });
    const item = itemsById[line.itemId];
    if (!item || item.status !== "active") return skip("unavailable");
    const variant = line.variantId ? findVariant(item, line.variantId) : null;
    if (line.variantId && !variant) return skip("option-gone");
    if (!line.variantId && hasVariants(item)) return skip("pick-option");
    const stock = variant ? variant.stockNum : item.stockNum;
    if (stock <= 0) return skip("sold-out");
    const key = lineKey(line);
    const have = inCart.get(key) ?? 0;
    const room = stock - have;
    if (room <= 0) return skip("in-cart");

    const add = Math.min(line.quantity, room);
    if (add < line.quantity) plan.capped.push({ name, added: add, ordered: line.quantity });
    if ((variant ? variant.price : item.price) !== line.price) plan.priceChanged = true;
    inCart.set(key, have + add);
    plan.adds.push({ item, variantId: line.variantId, add, target: have + add });
    plan.units += add;
  });
  return plan;
};

export const buyAgainMessage = (
  orderNumber: string,
  plan: BuyAgainPlan,
): { type: "success" | "info" | "warning"; message: string } => {
  const { units, priceChanged, capped, skipped } = plan;
  const parts = [
    units > 0
      ? `Added ${units} ${units === 1 ? "item" : "items"} from ${orderNumber} to your cart.`
      : `Nothing from ${orderNumber} could be added.`,
    priceChanged ? "Some prices have changed since then." : "",
    ...capped.map(({ name, added, ordered }) => `${name}: ${added} of ${ordered}, all that's in stock.`),
    skipped.length > 0
      ? `Not added: ${skipped.map((s) => `${s.name} (${BUY_AGAIN_SKIP_TEXT[s.reason]})`).join(", ")}.`
      : "",
  ].filter(Boolean);
  const type = units === 0 ? "warning" : capped.length > 0 || skipped.length > 0 ? "info" : "success";
  return { type, message: parts.join(" ") };
};
