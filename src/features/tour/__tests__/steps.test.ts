import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addItemToCart } from "../../cartActions";
import { PRODUCT_FILL, tourSalePrice } from "../fills";
import { TOUR_STEP_IDS, isTourStepId, knownStepId } from "../stepIds";
import { TOUR_PARTS, TOUR_STEPS, TourStepId } from "../steps";
import { FIRST_STEP } from "../tourSlice";
import getItemSchema from "../../../pages/Seller/Products/productSchema";
import { SEED_IMAGES } from "../../../seed/images";
import { startVisitor } from "../../../test/tourVisitor";

const step = (id: TourStepId) => TOUR_STEPS.find((s) => s.id === id)!;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 23, 12));
});
afterEach(() => vi.useRealTimers());

describe("the tour's steps", () => {
  it("are the known ids, once each, from the first step", () => {
    const ids = TOUR_STEPS.map(({ id }) => id);
    expect(ids).toEqual([...TOUR_STEP_IDS]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe(FIRST_STEP);
    expect(isTourStepId("pack")).toBe(true);
    expect(isTourStepId("buy-cart")).toBe(false);
    expect(knownStepId("pack")).toBe("pack");
    expect(knownStepId("buy-cart")).toBeNull();
  });

  it("go through the parts in order", () => {
    const parts = TOUR_STEPS.map(({ part }) => part);
    expect(parts).toEqual([...parts].sort());
    expect([...new Set(parts)]).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(Object.values(TOUR_PARTS)).toEqual([
      "Open shop", "Go shopping", "Ship it", "While it travels", "It arrives", "Wrap up",
    ]);
  });

  it("only the steps the story needs have no Skip", () => {
    expect(TOUR_STEPS.filter(({ isRequired }) => isRequired).map(({ id }) => id)).toEqual([
      "pick-store", "product-form", "product-save", "log-in", "add-to-cart", "place-order", "pack", "ship",
    ]);
  });

  it("every step to do has an ending and a page", () => {
    TOUR_STEPS.filter(({ kind }) => kind !== "look").forEach(({ id, isDone, page }) => {
      expect(isDone, id).toBeDefined();
      expect(page, id).toBeDefined();
    });
  });

  it("no text or title has a long dash or an exclamation mark", () => {
    const visitor = startVisitor();
    TOUR_STEPS.forEach(({ id, title, text }) => {
      visitor.walkTo(id);
      expect(`${title} ${text(visitor.context())}`, id).not.toMatch(/[—–!]|undefined/);
    });
  });
});

describe("texts that follow the state", () => {
  it("2.8 mentions the cart's other items only when they'd be ordered", () => {
    const visitor = startVisitor();
    visitor.walkTo("check-out");
    const text = () => step("check-out").text(visitor.context());
    expect(text()).not.toMatch(/other items/);
    const other = visitor.store.getState().items.find(({ id }) => id === "item-tt-diver-watch-steel")!;
    visitor.store.dispatch(addItemToCart(other));
    expect(text()).toMatch(/other items in the cart are ordered too/);
  });

  it("2.8 doesn't offer what the grey is over", () => {
    const visitor = startVisitor();
    visitor.walkTo("check-out");
    expect(step("check-out").text(visitor.context())).toBe(
      "A shopper can change how many they want here. When you're ready, press Checkout.",
    );
  });

  it("5.3 counts down to the arrival", () => {
    const visitor = startVisitor();
    visitor.walkTo("arrive");
    const deliverAt = visitor.context().shipment!.deliverAt!;
    vi.setSystemTime(deliverAt - 11_400);
    expect(step("arrive").text(visitor.context())).toMatch(/about 12 seconds/);
    vi.setSystemTime(deliverAt - 400);
    expect(step("arrive").text(visitor.context())).toMatch(/about\s+1 second\b/);
  });

  it("5.4 and 5.5 say the parcel has to arrive first, only while it hasn't", () => {
    const visitor = startVisitor();
    visitor.walkTo("arrive");
    vi.setSystemTime(visitor.context().shipment!.deliverAt! - 12_000);
    const texts = () => (["review", "ask-return"] as const).map((id) => step(id).text(visitor.context()));
    texts().forEach((text) => expect(text).toMatch(/wait for the parcel, which arrives in about 12 seconds/));
    vi.advanceTimersByTime(12_000);
    texts().forEach((text) => expect(text).not.toMatch(/parcel/));
  });

  it("2.2 names the icon, which phones show without a label", () => {
    const visitor = startVisitor();
    visitor.walkTo("log-in");
    expect(step("log-in").text(visitor.context())).toMatch(/^Press the person icon/);
  });

  it("the seller's links start at the menu button where there is one", () => {
    const visitor = startVisitor();
    visitor.walkTo("open-products");
    const text = () => step("open-products").text(visitor.context());
    expect(text()).not.toMatch(/menu button/);
    visitor.go("/seller", "menu-button");
    expect(text()).toMatch(/menu button/);
  });
});

describe("fill values", () => {
  it("the product is the spec's, and the form accepts it", () => {
    expect(PRODUCT_FILL).toEqual({
      name: "Nile dress watch",
      description: "A slim dress watch with a leather strap, light enough to forget you're wearing it.",
      price: "89",
      stockNum: "12",
      image: SEED_IMAGES["minimal-quartz-watch"],
    });
    const schema = getItemSchema(1).pick(["name", "description", "price", "stockNum"]);
    expect(schema.isValidSync(PRODUCT_FILL)).toBe(true);
  });

  it("the sale takes $10 off, or half when it's $20 or under", () => {
    expect(tourSalePrice(89)).toBe(79);
    expect(tourSalePrice(20)).toBe(10);
    expect(tourSalePrice(15)).toBe(7.5);
    // whole cents: the price field takes 2 decimals at most
    expect(tourSalePrice(15.25)).toBe(7.63);
    // half a cent rounds back up to the same price, which would change nothing
    expect(tourSalePrice(0.01)).not.toBe(0.01);
  });

  it("only the steps with a form to fill offer it", () => {
    expect(TOUR_STEPS.filter(({ form }) => form?.fill).map(({ id }) => id)).toEqual([
      "product-form", "change-price", "search", "review", "ask-return",
    ]);
  });
});
