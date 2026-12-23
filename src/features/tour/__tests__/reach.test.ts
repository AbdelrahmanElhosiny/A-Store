import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROUTES } from "../../../constant/routes";
import { startVisitor } from "../../../test/tourVisitor";
import { addOrder } from "../../ordersSlice";
import { PRODUCT_FILL } from "../fills";
import { isOnOtherSide, isOutOfReach, missingFill, missingProductFill, reachableTrail } from "../reach";
import type { TourStepId } from "../stepIds";
import { TOUR_STEPS } from "../steps";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const at = (id: TourStepId, path?: string) => {
  const visitor = startVisitor();
  visitor.walkTo(id);
  if (path) visitor.go(path);
  return { step: TOUR_STEPS.find((step) => step.id === id)!, c: visitor.context() };
};

describe("reachableTrail", () => {
  it("is empty on the other side of the site from the step's page", () => {
    const { step, c } = at("new-order", ROUTES.home);
    expect(isOnOtherSide(step, c)).toBe(true);
    expect(reachableTrail(step, c)).toEqual([]);
  });

  it("isn't for switching sides, which starts there", () => {
    const { step, c } = at("ship-to-seller");
    expect(isOnOtherSide(step, c)).toBe(false);
    expect(reachableTrail(step, c)).toEqual(["mode-switch"]);
  });

  it.each<[TourStepId, string]>([
    ["save-product", ROUTES.product("item-tt-smart-watch")],
    ["add-to-cart", ROUTES.product("item-tt-smart-watch")],
    ["pack", ROUTES.sellerOrder("order-A-10013")],
    ["ship", ROUTES.sellerOrder("order-A-10013")],
    ["approve-return", ROUTES.sellerOrder("order-A-10013")],
  ])("%s counts only on its own page", (id, elsewhere) => {
    const there = at(id);
    const own = { ...there.c, pathname: `${there.step.page!(there.c)}/` };
    expect(reachableTrail(there.step, own)).toEqual(there.step.trail(own));
    expect(reachableTrail(there.step, { ...there.c, pathname: elsewhere })).toEqual([]);
  });
});

describe("a message the bell no longer lists", () => {
  // it keeps the newest 20
  const buyMore = (visitor: ReturnType<typeof startVisitor>, seller = false) => {
    const { shipment } = visitor.context();
    for (let n = 0; n < 20; n += 1) {
      const at = Date.now() + n + 1;
      visitor.store.dispatch(addOrder({
        ...visitor.context().order!, id: `order-more-${n}`, number: `A-2${n}`, placedAt: at,
        shipments: [{
          ...shipment!, id: `more-${n}`, deliverAt: undefined,
          history: [{ status: "placed", at }, ...(seller ? [] : [{ status: "shipped" as const, at }])],
        }],
      }));
    }
  };

  it.each<[TourStepId, boolean]>([["new-order", true], ["open-order", false]])(
    "leaves %s with nothing to light", (id, seller) => {
      const visitor = startVisitor();
      visitor.walkTo(id);
      const step = TOUR_STEPS.find((one) => one.id === id)!;
      expect(isOutOfReach(step, visitor.context())).toBe(false);
      expect(reachableTrail(step, visitor.context())[0]).toBe("bell");
      buyMore(visitor, seller);
      expect(isOutOfReach(step, visitor.context())).toBe(true);
      expect(reachableTrail(step, visitor.context())).toEqual([]);
    });
});

describe("missingFill", () => {
  const values = { stars: 5, text: "Light" };
  it("keeps what's there, and is everything when that isn't enough", () => {
    expect(missingFill(values, ([name]) => name === "text")).toEqual({ stars: 5 });
    expect(missingFill(values, () => false)).toEqual(values);
    expect(missingFill(values, () => true)).toEqual(values);
  });
});

describe("missingProductFill", () => {
  const { name, description, price, stockNum, image } = PRODUCT_FILL;
  const status = "active";
  // the price has its own field only without options
  const withPriceField = (hasField = true) => {
    const { c } = at("product-save");
    return { ...c, hasMarker: (marker: string) => hasField && marker === "product-price" };
  };

  it("has only the fields that aren't right, and none when all are", () => {
    const c = withPriceField();
    const isReady = ([field]: string[]) => field !== "price" && field !== "description";
    expect(missingProductFill(c, isReady, false)).toEqual({ price, description });
    expect(missingProductFill(c, () => true, true)).toEqual({});
    expect(missingProductFill(c, () => false, false)).toEqual({ name, description, price, stockNum, status });
  });

  it("has the picture too when it's asked for, unless there is one", () => {
    const c = withPriceField();
    expect(missingProductFill(c, () => false, true)).toEqual({ name, description, price, stockNum, status, image });
    expect(missingProductFill(c, ([field]) => field === "image", true)).not.toHaveProperty("image");
  });

  it("leaves out price and stock when the product has options", () => {
    expect(missingProductFill(withPriceField(false), () => false, false)).toEqual({ name, description, status });
  });
});
