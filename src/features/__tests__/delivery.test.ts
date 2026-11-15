import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import { deliveryFeeFor, deliveryText, freeDeliveryHint } from "../delivery";

const carry = { deliveryFee: 5, freeDeliveryOver: 50 };
const seedStores = buildSeed(0).stores;
const storeNamed = (name: string) => seedStores.find((store) => store.name === name)!;

describe("deliveryFeeFor", () => {
  it("fee below the threshold", () => {
    expect(deliveryFeeFor(carry, 49.99)).toBe(5);
  });

  it("free at exactly the threshold", () => {
    expect(deliveryFeeFor(carry, 50)).toBe(0);
  });

  it("no threshold always charges", () => {
    expect(deliveryFeeFor({ deliveryFee: 6, freeDeliveryOver: null }, 500)).toBe(6);
  });

  it("compares in cents, not floats", () => {
    const total = 6.52 * 5 + 17.4; // 49.99999999999999
    expect(total).toBeLessThan(50);
    expect(deliveryFeeFor(carry, total)).toBe(0);
    expect(deliveryFeeFor(carry, 49.99)).toBe(5);
    expect(deliveryFeeFor(carry, 49.994)).toBe(5);
  });

  it("free store", () => {
    expect(deliveryFeeFor({ deliveryFee: 0, freeDeliveryOver: null }, 1)).toBe(0);
  });
});

describe("deliveryText", () => {
  it("deliveryText", () => {
    expect(
      ["Tick & Tock", "Carry Co.", "Pocket Signal", "Hearth Lane"].map((name) =>
        deliveryText(storeNamed(name)),
      ),
    ).toEqual([
      "Free delivery",
      "Delivery $5, free over $50",
      "Delivery $7, free over $100",
      "Delivery $6",
    ]);
  });
});

describe("freeDeliveryHint", () => {
  it("freeDeliveryHint", () => {
    expect(freeDeliveryHint(carry, 29)).toBe("Add $21 more for free delivery");
    expect(freeDeliveryHint(carry, 50)).toBe("Free delivery on orders over $50");
    expect(freeDeliveryHint(storeNamed("Hearth Lane"), 10)).toBeNull();
    expect(freeDeliveryHint(storeNamed("Tick & Tock"), 10)).toBeNull();
  });

  it("hint compares in cents too", () => {
    expect(freeDeliveryHint(carry, 6.52 * 5 + 17.4)).toBe("Free delivery on orders over $50");
    expect(freeDeliveryHint(carry, 49.99)).toBe("Add $0.01 more for free delivery");
  });

  it("hint keeps cents", () => {
    expect(freeDeliveryHint(carry, 45.5)).toBe("Add $4.50 more for free delivery");
  });
});
