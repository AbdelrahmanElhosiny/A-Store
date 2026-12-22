import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROUTES } from "../../../constant/routes";
import { startVisitor } from "../../../test/tourVisitor";
import { PRODUCT_FILL } from "../fills";
import { isOnOtherSide, missingProductFill, reachableTrail } from "../reach";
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

describe("missingProductFill", () => {
  const { name, description, price, stockNum } = PRODUCT_FILL;
  it("has only the fields that aren't right, and none when all are", () => {
    const { c } = at("product-save");
    const isReady = ([field]: string[]) => field !== "price" && field !== "description";
    expect(missingProductFill(c, isReady, () => true)).toEqual({ price, description });
    expect(missingProductFill(c, () => true, () => true)).toBeNull();
    expect(missingProductFill(c, () => false, () => true)).toEqual({ name, description, price, stockNum });
  });

  it("leaves out price and stock when the product has options", () => {
    const { c } = at("product-save");
    expect(missingProductFill(c, () => false, (marker) => marker !== "product-price")).toEqual({ name, description });
  });
});
