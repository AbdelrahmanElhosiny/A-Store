import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROUTES } from "../../../constant/routes";
import { liveOrder } from "../../../test/sellerState";
import { startVisitor } from "../../../test/tourVisitor";
import { addItemToCart, logInAs, removeFromCart } from "../../cartActions";
import { cancelShipmentAndRestock, declineShipmentReturn, packShipment, shipShipment } from "../../fulfilmentActions";
import { decreaseStock, setItemsStatus, updateItem } from "../../itemSlice";
import { addOrder } from "../../ordersSlice";
import { logOut } from "../../sessionSlice";
import { findTourItem, findTourOrder, nextPlace, settleTour } from "../settle";
import { TOUR_STEPS, TourStepId } from "../steps";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 23, 12));
});
afterEach(() => vi.useRealTimers());

const visitorAt = (step: TourStepId) => {
  const visitor = startVisitor();
  visitor.walkTo(step);
  return visitor;
};
const archive = (visitor: ReturnType<typeof startVisitor>) =>
  visitor.store.dispatch(setItemsStatus({ ids: ["item-tour"], status: "archived" }));

describe("the story", () => {
  it("each act leads to the next step, up to the finish", () => {
    const visitor = startVisitor();
    TOUR_STEPS.forEach(({ id }, index) => {
      expect(visitor.place().step).toBe(id);
      // nothing moves on before the act
      expect(visitor.settle(), id).toEqual({ place: visitor.place(), notice: null, account: null });
      expect(visitor.place().step).toBe(id);
      expect(visitor.act(), id).toBe(TOUR_STEPS[index + 1]?.id ?? null);
    });
    expect(visitor.store.getState().tour).toMatchObject({ place: null, isDone: true });
  });

  it("writes the product with its first price, then the order", () => {
    const visitor = visitorAt("change-price");
    expect(visitor.place()).toMatchObject({ itemId: "item-tour", priceWas: 89 });
    visitor.walkTo("follow-order");
    expect(visitor.place()).toMatchObject({ itemId: "item-tour", priceWas: 89 });
    expect(visitor.place().orderId).toBe(visitor.context().order!.id);
  });

  it("gives back the same place when nothing changed", () => {
    const visitor = visitorAt("pack");
    const place = visitor.place();
    expect(settleTour(place, visitor.world()).place).toBe(place);
  });
});

describe("something the step needs is gone", () => {
  it("the item, archived at 2.4: back to adding one", () => {
    const visitor = visitorAt("open-product");
    const { startedAt } = visitor.place();
    archive(visitor);
    expect(visitor.settle()).toEqual({
      place: { step: "open-products", startedAt }, notice: "product-gone", account: null,
    });
  });

  it("the item, sold out before the order: the same, even while it's in the cart", () => {
    const visitor = visitorAt("open-product");
    visitor.store.dispatch(decreaseStock([{ itemId: "item-tour", quantity: 12 }]));
    expect(visitor.settle()).toMatchObject({ place: { step: "open-products" }, notice: "product-gone" });

    const later = visitorAt("place-order");
    later.store.dispatch(decreaseStock([{ itemId: "item-tour", quantity: 12 }]));
    expect(later.settle()).toMatchObject({ place: { step: "open-products" }, notice: "product-gone" });
  });

  it("the item, archived after the order: no change", () => {
    const visitor = visitorAt("pack");
    archive(visitor);
    expect(visitor.settle()).toEqual({ place: visitor.place(), notice: null, account: null });
    expect(visitor.place().step).toBe("pack");
  });

  it("the cart line, removed at 2.8: back to adding it", () => {
    const visitor = visitorAt("check-out");
    visitor.store.dispatch(removeFromCart("item-tour"));
    expect(visitor.settle()).toMatchObject({ place: { step: "add-to-cart" }, notice: "cart-gone", account: null });
  });

  it("the order, cancelled at 3.3: back to buying it", () => {
    const visitor = visitorAt("pack");
    visitor.store.dispatch(cancelShipmentAndRestock(visitor.ref()));
    const { place, notice } = visitor.settle();
    expect(place).toMatchObject({ step: "search", itemId: "item-tour" });
    expect(place).not.toHaveProperty("orderId");
    expect(notice).toBe("order-gone");
  });
});

describe("bought by hand, outside the tour", () => {
  // from anywhere, by the account the visitor is left with
  const buy = (visitor: ReturnType<typeof startVisitor>) => {
    visitor.store.dispatch(logInAs("buyer", "acc-ahmed"));
    if (!visitor.store.getState().accounts.some((a) => a.role === "buyer" && a.id === "acc-ahmed" && a.cart.length))
      visitor.store.dispatch(addItemToCart(visitor.context().item!));
    visitor.orderAll();
  };

  it.each(["to-shop", "search", "open-cart"] as const)("resumed at %s, it goes on to following the order", (step) => {
    const visitor = visitorAt(step);
    buy(visitor);
    visitor.go(ROUTES.seller);
    expect(visitor.settle()).toMatchObject({ place: { step: "follow-order" }, notice: null, account: null });
    expect(visitor.place().orderId).toBe(visitor.context().order!.id);
  });

  it.each(["to-shop", "search", "open-cart"] as const)("the same at %s when that was the last one", (step) => {
    const visitor = visitorAt(step);
    visitor.store.dispatch(decreaseStock([{ itemId: "item-tour", quantity: 11 }]));
    buy(visitor);
    expect(visitor.store.getState().items.find(({ id }) => id === "item-tour")?.stockNum).toBe(0);
    visitor.go(ROUTES.seller);
    expect(visitor.settle()).toMatchObject({ place: { step: "follow-order" }, notice: null });
  });

  it("following the order still wants Ahmed", () => {
    const visitor = visitorAt("open-cart");
    buy(visitor);
    visitor.store.dispatch(logOut({ role: "buyer" }));
    expect(visitor.settle()).toMatchObject({ place: { step: "follow-order" }, account: "buyer" });
  });

  it("a cancelled order gives way to a newer one, without buying again", () => {
    const visitor = visitorAt("pack");
    const cancelled = visitor.ref();
    vi.advanceTimersByTime(1_000);
    buy(visitor);
    visitor.store.dispatch(cancelShipmentAndRestock(cancelled));
    expect(visitor.settle()).toMatchObject({ place: { step: "pack" }, notice: null });
    expect(visitor.place().orderId).not.toBe(cancelled.orderId);
    expect(visitor.place().orderId).toBe(visitor.context().order!.id);
  });
});

describe("the account", () => {
  it("someone else at 1.2 is the wrong one; nobody is fine", () => {
    const visitor = visitorAt("pick-store");
    expect(visitor.settle().account).toBeNull();
    visitor.store.dispatch(logInAs("seller", "acc-karim"));
    expect(visitor.settle()).toMatchObject({ place: { step: "pick-store" }, account: "seller" });
  });

  it("someone else, or nobody, at 2.5 is the wrong one", () => {
    const visitor = visitorAt("save-product");
    visitor.store.dispatch(logInAs("buyer", "acc-omar"));
    expect(visitor.settle()).toMatchObject({ place: { step: "save-product" }, account: "buyer" });
    visitor.store.dispatch(logOut({ role: "buyer" }));
    expect(visitor.settle().account).toBe("buyer");
  });

  it("the cart is Ahmed's, whoever is signed in", () => {
    const visitor = visitorAt("check-out");
    visitor.store.dispatch(logInAs("buyer", "acc-omar"));
    expect(visitor.settle()).toMatchObject({ place: { step: "check-out" }, notice: null, account: "buyer" });
  });
});

describe("steps that can't be done any more, or already are", () => {
  it("the return declined at 6.2: finished", () => {
    const visitor = visitorAt("return-came");
    visitor.store.dispatch(declineShipmentReturn(visitor.ref(), "Worn already"));
    expect(visitor.settle()).toEqual({ place: null, notice: null, account: null });
  });

  it("skipping 5.5: finished", () => {
    expect(visitorAt("ask-return").next()).toEqual({ place: null, notice: null, account: null });
  });

  it("skipping 5.3 and 5.4 before the parcel arrives waits at 5.5", () => {
    const visitor = visitorAt("arrive");
    expect(visitor.next().place?.step).toBe("review");
    expect(visitor.next().place?.step).toBe("ask-return");
    expect(visitor.settle().place?.step).toBe("ask-return");
    vi.advanceTimersByTime(30_000);
    expect(visitor.settle().place?.step).toBe("ask-return");
    expect(visitor.act()).toBe("return-to-seller");
  });

  it("skipping 5.5 before the parcel arrives: finished", () => {
    const visitor = visitorAt("arrive");
    visitor.next();
    visitor.next();
    expect(visitor.next()).toEqual({ place: null, notice: null, account: null });
  });

  it("part 6 isn't passed over because nobody has asked yet", () => {
    const visitor = visitorAt("ask-return");
    const place = { ...visitor.place(), step: "return-to-seller" };
    expect(settleTour(place, visitor.world()).place?.step).toBe("return-to-seller");
  });

  it("a product with variants has no price cell: 1.10 is passed over", () => {
    const visitor = visitorAt("change-price");
    visitor.store.dispatch(
      updateItem({
        ...visitor.context().item!,
        options: [{ name: "Strap", values: ["Black"] }],
        variants: [{ id: "item-tour-v1", values: ["Black"], price: 89, stockNum: 12, sku: "T-1" }],
      }),
    );
    expect(visitor.settle().place?.step).toBe("to-shop");
  });

  it("a step it doesn't know starts again from the first", () => {
    const visitor = startVisitor();
    const place = { ...visitor.place(), step: "buy-cart" };
    expect(settleTour(place, visitor.world()).place?.step).toBe("intro-sides");
    expect(nextPlace(place, visitor.world()).place?.step).toBe("intro-sides");
  });

  it.each(["product-text", "product-price", "product-picture"])("the old step %s is the product page's one", (step) => {
    const visitor = visitorAt("product-form");
    const place = { ...visitor.place(), step };
    expect(settleTour(place, visitor.world()).place?.step).toBe("product-form");
  });

  it("the return window closed at 5.5: finished", () => {
    const visitor = visitorAt("ask-return");
    vi.advanceTimersByTime(15 * 24 * 60 * 60 * 1000);
    expect(visitor.settle().place).toBeNull();
  });

  it("an order that has already shipped at 3.3 goes on to the sale", () => {
    const visitor = visitorAt("pack");
    visitor.store.dispatch(packShipment(visitor.ref()));
    visitor.store.dispatch(shipShipment(visitor.ref(), "Nile Express", "NE123456789"));
    expect(visitor.settle().place?.step).toBe("see-sale");
  });

  it("an address with a slash at its end is the same page", () => {
    const visitor = visitorAt("open-products");
    visitor.go(`${ROUTES.sellerProducts}/`);
    expect(visitor.settle().place?.step).toBe("add-product");
  });
});

describe("finding the tour's own product and order", () => {
  it("an older item of the same name isn't picked", () => {
    const visitor = startVisitor();
    visitor.addProduct("item-old");
    vi.advanceTimersByTime(1_000);
    const place = { step: "product-save", startedAt: Date.now() };
    expect(findTourItem(visitor.store.getState(), place)).toBeNull();
    visitor.addProduct("item-other-store", "store-carry-co");
    expect(findTourItem(visitor.store.getState(), place)).toBeNull();
    visitor.addProduct("item-new");
    expect(findTourItem(visitor.store.getState(), place)?.id).toBe("item-new");
  });

  it("in an order from two stores, the shipment is Tick & Tock's", () => {
    const visitor = visitorAt("check-out");
    const { items } = visitor.store.getState();
    const other = items.find((item) => item.storeId !== "store-tick-tock" && !item.variants && item.stockNum > 0)!;
    visitor.store.dispatch(addItemToCart(other));
    const order = visitor.orderAll();
    expect(order.shipments).toHaveLength(2);
    const found = findTourOrder(visitor.store.getState(), visitor.place());
    expect(found?.order.id).toBe(order.id);
    expect(found?.shipment.storeId).toBe("store-tick-tock");
  });

  it("an order placed before the tour started is ignored", () => {
    const visitor = visitorAt("open-product");
    const { startedAt } = visitor.place();
    const line = { itemId: "item-tour", name: "Nile dress watch", price: 79, quantity: 1 };
    const add = (id: string, placedAt: number) =>
      visitor.store.dispatch(addOrder(liveOrder(placedAt, [{ lines: [line] }], { id })));
    add("order-before", startedAt - 1);
    expect(findTourOrder(visitor.store.getState(), visitor.place())).toBeNull();
    add("order-after", startedAt);
    expect(findTourOrder(visitor.store.getState(), visitor.place())?.order.id).toBe("order-after");
  });
});
