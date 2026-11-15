import { ValidationError } from "yup";
import { addressSchema } from "../utils/validation";
import { CartRow, rowPrice } from "./cart";
import { isExpired } from "./cardUtils";
import { Address, PaymentMethod, Store } from "./types";

// What checkout shows and orders, worked out from the cart, the address
// book and the saved payment methods. Pure: the page passes `now`.

// Addresses saved before sign-up asked for a city have city "": they need
// an edit before anything can ship there.
export const isAddressComplete = (a: Address): boolean => addressSchema.isValidSync(a);

// the address form's fields, top to bottom
const FORM_ORDER = ["label", "name", "line1", "line2", "city", "zipCode", "phoneNum"];

// What to fix first: the message of the first field in the form that fails,
// e.g. "Enter a city". null for a complete address.
export const addressProblem = (a: Address): string | null => {
  try {
    addressSchema.validateSync(a, { abortEarly: false });
    return null;
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    const { inner, message } = error;
    // by the form's order: yup's own order isn't the form's. A field can
    // fail more than one rule: its first one ("Enter …") counts.
    const field = FORM_ORDER.find((key) => inner.some(({ path }) => path === key));
    return inner.find(({ path }) => path === field)?.message ?? message;
  }
};

// Cash on delivery always works; a card only until it expires.
export const isUsablePayment = (m: PaymentMethod, now: number): boolean =>
  m.kind === "cod" || !isExpired(m.expMonth ?? 0, m.expYear ?? 0, now);

// The buyer's pick while it's still there and complete, else the default,
// else the first complete address. null: nothing to ship to yet.
export const pickAddress = (
  addresses: Address[],
  pickedId: string | null,
): Address | null => {
  const complete = addresses.filter(isAddressComplete);
  return (
    complete.find(({ id }) => id === pickedId) ??
    complete.find(({ isDefault }) => isDefault) ??
    complete[0] ??
    null
  );
};

// cash on delivery for an account saved before every buyer had it
const COD: PaymentMethod = { id: "cod", kind: "cod", isDefault: false };

// The pick while usable, else the default while usable (an expired default
// card is never trusted), else cash on delivery.
export const pickPayment = (
  methods: PaymentMethod[],
  pickedId: string | null,
  now: number,
): PaymentMethod => {
  const usable = methods.filter((m) => isUsablePayment(m, now));
  return (
    usable.find(({ id }) => id === pickedId) ??
    usable.find(({ isDefault }) => isDefault) ??
    methods.find(({ kind }) => kind === "cod") ??
    COD
  );
};

// what one store sends
export interface CheckoutGroup {
  store: Store;
  rows: CartRow[];
  itemsTotal: number;
  // the same rule as buildOrder, so the review and the saved order agree
  deliveryFee: number;
}

// The rows that order something, one group per store, in the order the cart
// first mentions each store (the order's shipments come out the same way).
export const groupCartByStore = (
  rows: CartRow[],
  storesById: Record<string, Store>,
): CheckoutGroup[] => {
  const byStore = new Map<string, CartRow[]>();
  rows
    .filter(({ orderableNum }) => orderableNum > 0)
    .forEach((row) => {
      const list = byStore.get(row.item.storeId) ?? [];
      list.push(row);
      byStore.set(row.item.storeId, list);
    });

  return [...byStore].flatMap(([storeId, storeRows]) => {
    const store = storesById[storeId];
    if (!store) return [];
    // the variant's own price, never the item's "from" price
    const itemsTotal = storeRows.reduce(
      (sum, row) => sum + rowPrice(row) * row.orderableNum,
      0,
    );
    const isFree =
      store.freeDeliveryOver !== null && itemsTotal >= store.freeDeliveryOver;
    return [
      { store, rows: storeRows, itemsTotal, deliveryFee: isFree ? 0 : store.deliveryFee },
    ];
  });
};

export const checkoutTotals = (groups: CheckoutGroup[]) => {
  const units = groups.reduce(
    (sum, { rows }) => sum + rows.reduce((n, { orderableNum }) => n + orderableNum, 0),
    0,
  );
  const itemsTotal = groups.reduce((sum, group) => sum + group.itemsTotal, 0);
  const delivery = groups.reduce((sum, group) => sum + group.deliveryFee, 0);
  return { units, itemsTotal, delivery, total: itemsTotal + delivery };
};
