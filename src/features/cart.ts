import { CartLine, Item } from "./types";

// Pure cart helpers, shared by the guest cart (session) and buyer carts
// (accounts). They return a new array and never change the one passed in.

// "itemId", or "itemId:variantId" for a variant
export const lineKey = ({
  itemId,
  variantId,
}: {
  itemId: string;
  variantId?: string;
}) => (variantId ? `${itemId}:${variantId}` : itemId);

const isLine =
  (itemId: string, variantId?: string) =>
  (line: CartLine) =>
    line.itemId === itemId && line.variantId === variantId;

export const stockOf = (item: Item, variantId?: string) =>
  variantId
    ? (item.variants?.find(({ id }) => id === variantId)?.stockNum ?? 0)
    : item.stockNum;

// What stops a cart line being ordered in full: the item was unlisted
// (archived or back to draft), it sold out, or less is left than asked for.
export type CartProblem = "inactive" | "sold-out" | "short" | null;

// a cart line joined with its item
export interface CartRow {
  item: Item;
  quantity: number;
  // what can actually be ordered: the stock may have dropped since adding
  orderableNum: number;
  problem: CartProblem;
}

// Cart lines with their items, in cart order. A line whose item (or
// variant) is gone is dropped; the others say how much can be ordered.
export const joinCart = (
  cart: CartLine[],
  itemsById: Record<string, Item>,
): CartRow[] =>
  cart.flatMap(({ itemId, variantId, quantity }): CartRow[] => {
    const item = itemsById[itemId];
    if (!item) return [];
    if (variantId && !item.variants?.some(({ id }) => id === variantId)) return [];
    if (item.status !== "active")
      return [{ item, quantity, orderableNum: 0, problem: "inactive" }];
    const stock = stockOf(item, variantId);
    if (stock <= 0) return [{ item, quantity, orderableNum: 0, problem: "sold-out" }];
    if (stock < quantity)
      return [{ item, quantity, orderableNum: stock, problem: "short" }];
    return [{ item, quantity, orderableNum: quantity, problem: null }];
  });

// one more of the item, but never past its stock
export const addToCart = (
  cart: CartLine[],
  item: Item,
  variantId?: string,
): CartLine[] => {
  const stock = stockOf(item, variantId);
  const line = cart.find(isLine(item.id, variantId));
  if (!line) {
    if (stock <= 0) return cart;
    const added: CartLine = variantId
      ? { itemId: item.id, variantId, quantity: 1 }
      : { itemId: item.id, quantity: 1 };
    return [...cart, added];
  }
  if (line.quantity >= stock) return cart;
  return cart.map((other) =>
    other === line ? { ...line, quantity: line.quantity + 1 } : other,
  );
};

// an exact quantity (from a stepper); 0 or less removes the line
export const setLineQuantity = (
  cart: CartLine[],
  itemId: string,
  quantity: number,
  variantId?: string,
): CartLine[] => {
  const matches = isLine(itemId, variantId);
  if (quantity <= 0) return cart.filter((line) => !matches(line));
  if (!cart.some(matches)) {
    const added: CartLine = variantId
      ? { itemId, variantId, quantity }
      : { itemId, quantity };
    return [...cart, added];
  }
  return cart.map((line) => (matches(line) ? { ...line, quantity } : line));
};

// The guest's cart joins the account's on login: quantities add up, but
// not past the stock, and never below what the account already had.
// stockById is keyed by lineKey.
export const mergeCarts = (
  account: CartLine[],
  guest: CartLine[],
  stockById: Record<string, number>,
): CartLine[] =>
  guest.reduce((merged, guestLine) => {
    const key = lineKey(guestLine);
    const line = merged.find((other) => lineKey(other) === key);
    const had = line?.quantity ?? 0;
    const quantity = Math.max(
      Math.min(had + guestLine.quantity, stockById[key] ?? 0),
      had,
    );
    if (line)
      return merged.map((other) =>
        other === line ? { ...line, quantity } : other,
      );
    return quantity > 0 ? [...merged, { ...guestLine, quantity }] : merged;
  }, account);

// Every line of these items, variants too: they were deleted, archived or
// put back to draft. The same array when none of them is in the cart.
export const removeItemsFromCart = (cart: CartLine[], itemIds: string[]): CartLine[] =>
  cart.some(({ itemId }) => itemIds.includes(itemId))
    ? cart.filter(({ itemId }) => !itemIds.includes(itemId))
    : cart;

