import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import { BuyAgainPlan, buyAgainMessage, planBuyAgain } from "../buyAgain";
import { buyAgain, canBuyAgain, canBuyAgainShipment } from "../buyerOrderActions";
import { selectCart } from "../selectors";
import { CartLine, Item, OrderLine } from "../types";

const NOW = Date.UTC(2026, 10, 14, 12);
const WATCH = "item-tt-field-watch-38-mm";
const CASE = "item-ps-clear-phone-case";
const WALLET = "item-cc-leather-wallet";
const KIDS = "item-tt-kids-digital-watch";

const seed = buildSeed(NOW);
const lines = (number: string): OrderLine[] =>
  seed.orders.find((o) => o.number === number)!.shipments.flatMap((s) => s.lines);
const itemsWith = (patch: Record<string, Partial<Item>> = {}) =>
  Object.fromEntries(seed.items.map((i) => [i.id, { ...i, ...(patch[i.id] ?? {}) }]));
const plan = (number: string, patch: Record<string, Partial<Item>> = {}, cart: CartLine[] = []) =>
  planBuyAgain(lines(number), itemsWith(patch), cart);
const text = (number: string, p: BuyAgainPlan) => buyAgainMessage(number, p);

describe("planBuyAgain", () => {
  it("A-10001 goes back as it was", () => {
    const p = plan("A-10001");
    expect(p.adds).toHaveLength(1);
    expect(p.adds[0]).toMatchObject({ add: 1, target: 1 });
    expect(p.adds[0].item.id).toBe(WATCH);
    expect(text("A-10001", p)).toEqual({ type: "success", message: "Added 1 item from A-10001 to your cart." });
  });

  it("variant lines keep their variant", () => {
    const p = plan("A-10004");
    expect(p.adds.map(({ item, variantId, add }) => ({ itemId: item.id, variantId, add }))).toEqual([
      { itemId: CASE, variantId: `${CASE}-v2`, add: 2 },
      { itemId: WALLET, variantId: undefined, add: 1 },
    ]);
    expect(text("A-10004", p).message).toBe("Added 3 items from A-10004 to your cart.");
  });

  it("skips and caps, never past stock", () => {
    const archived = plan("A-10004", { [WALLET]: { status: "archived" } });
    expect(text("A-10004", archived)).toEqual({
      type: "info",
      message: "Added 2 items from A-10004 to your cart. Not added: Leather wallet (no longer sold).",
    });

    const capped = plan("A-10013", { [KIDS]: { stockNum: 1 } });
    expect(text("A-10013", capped).message).toBe(
      "Added 1 item from A-10013 to your cart. Kids' digital watch: 1 of 2, all that's in stock.",
    );

    const full = plan("A-10013", { [KIDS]: { stockNum: 2 } }, [{ itemId: KIDS, quantity: 2 }]);
    expect(full.adds).toEqual([]);
    expect(text("A-10013", full)).toEqual({
      type: "warning",
      message:
        "Nothing from A-10013 could be added. Not added: Kids' digital watch (your cart already has all in stock).",
    });

    const some = plan("A-10013", { [KIDS]: { stockNum: 2 } }, [{ itemId: KIDS, quantity: 1 }]);
    expect(some.adds[0]).toMatchObject({ add: 1, target: 2 });
  });

  it("variant removed or newly required", () => {
    const caseItem = seed.items.find((i) => i.id === CASE)!;
    const gone = plan("A-10004", {
      [CASE]: { variants: caseItem.variants!.filter((v) => v.id !== `${CASE}-v2`) },
    });
    expect(text("A-10004", gone).message).toContain(
      "Not added: Clear phone case, 6.1 inch (that option is gone)",
    );

    const required = planBuyAgain(
      [{ itemId: CASE, name: "Clear phone case", price: 10, quantity: 1 }],
      itemsWith(),
      [],
    );
    expect(required.skipped).toEqual([{ name: "Clear phone case", reason: "pick-option" }]);
    expect(text("X", required).message).toContain("(pick an option on its page)");
  });

  it("sold out", () => {
    const p = plan("A-10001", { [WATCH]: { stockNum: 0 } });
    expect(text("A-10001", p).message).toBe(
      "Nothing from A-10001 could be added. Not added: Field watch, 38 mm (sold out).",
    );
  });

  it("today's price", () => {
    const p = plan("A-10001", { [WATCH]: { price: 99 } });
    expect(text("A-10001", p).message).toBe(
      "Added 1 item from A-10001 to your cart. Some prices have changed since then.",
    );
  });
});

describe("buyAgain thunk", () => {
  const makeStore = (buyerId: string | null) => setupStore({ ...seed, session: { ...seed.session, buyerId } });

  it("adds the order's lines to the signed-in buyer's cart", () => {
    const store = makeStore("acc-ahmed");
    const p = store.dispatch(buyAgain("order-A-10001"));
    expect(p?.units).toBe(1);
    expect(selectCart(store.getState())).toEqual([{ itemId: WATCH, quantity: 1 }]);
  });

  it("variant lines and a single shipment", () => {
    const store = makeStore("acc-ahmed");
    const order = seed.orders.find((o) => o.number === "A-10004")!;
    store.dispatch(buyAgain(order.id, order.shipments[1].id));
    expect(selectCart(store.getState())).toEqual([{ itemId: WALLET, quantity: 1 }]);
    store.dispatch(buyAgain(order.id));
    expect(selectCart(store.getState())).toEqual([
      { itemId: WALLET, quantity: 2 },
      { itemId: CASE, variantId: `${CASE}-v2`, quantity: 2 },
    ]);
  });

  it("not this buyer's order, an unknown shipment, or nobody signed in: null", () => {
    const store = makeStore("acc-ahmed");
    const before = store.getState();
    expect(store.dispatch(buyAgain("order-A-10003"))).toBeNull();
    expect(store.dispatch(buyAgain("order-A-10001", "nope"))).toBeNull();
    expect(store.getState()).toBe(before);
    const guest = makeStore(null);
    expect(guest.dispatch(buyAgain("order-A-10001"))).toBeNull();
    expect(selectCart(guest.getState())).toEqual(selectCart(makeStore(null).getState()));
  });
});

describe("canBuyAgain", () => {
  const order = (n: string) => seed.orders.find((o) => o.number === n)!;
  it("only for delivered or cancelled orders and shipments past shipping", () => {
    expect(canBuyAgain(order("A-10001"), NOW)).toBe(true);
    expect(canBuyAgain(order("A-10013"), NOW)).toBe(false);
    expect(canBuyAgainShipment(order("A-10001").shipments[0], NOW)).toBe(true);
    expect(canBuyAgainShipment(order("A-10013").shipments[0], NOW)).toBe(false);
  });
});
