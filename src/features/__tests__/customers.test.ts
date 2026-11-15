import { describe, expect, it } from "vitest";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import {
  customerProfile,
  customersForStore,
  parseCustomerSort,
  sortCustomers,
} from "../customers";
import type { StoreShipment } from "../sellerOrders";
import { Order } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const seed = buildSeed(NOW);

// One store's shipments with their whole orders, newest first, as
// selectShipmentsForStore gives them: the other stores' halves and the
// payment are in the input, so the privacy test has something to leak.
const entriesOf = (orders: Order[], storeId: string): StoreShipment[] =>
  [...orders]
    .sort((a, b) => b.placedAt - a.placedAt)
    .flatMap((order) =>
      order.shipments
        .filter((shipment) => shipment.storeId === storeId)
        .map((shipment) => ({ order, shipment })),
    );
const tt = entriesOf(seed.orders, "store-tick-tock");
const cc = entriesOf(seed.orders, "store-carry-co");
const placedAtOf = (number: string) => seed.orders.find((o) => o.number === number)!.placedAt;

// every key of an object, and of the objects and arrays in it
const keysDeep = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(keysDeep);
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysDeep(inner)]);
  return [];
};

describe("customersForStore", () => {
  it("lists Tick & Tock's customers by spend", () => {
    const rows = customersForStore(tt);
    expect(rows.map(({ name }) => name)).toEqual(["Nour", "Ahmed", "Omar"]);
    expect(rows.map(({ totalSpent }) => totalSpent)).toEqual([318, 143, 97]);
    expect(rows.map(({ city }) => city)).toEqual(["Giza", "Cairo", "Alexandria"]);
    expect(rows.map(({ orders }) => orders)).toEqual([2, 2, 2]);
    expect(rows.map(({ units }) => units)).toEqual([2, 3, 3]);
    expect(rows.map(({ buyerId }) => buyerId)).toEqual(["acc-nour", "acc-ahmed", "acc-omar"]);
  });

  it("sort by last order", () => {
    const rows = customersForStore(tt);
    expect(sortCustomers(rows, "recent").map(({ name }) => name)).toEqual(["Ahmed", "Nour", "Omar"]);
    // and back, without changing the input
    expect(sortCustomers(sortCustomers(rows, "recent"), "spent").map(({ name }) => name)).toEqual([
      "Nour", "Ahmed", "Omar",
    ]);
    expect(rows.map(({ name }) => name)).toEqual(["Nour", "Ahmed", "Omar"]);
  });

  it("ties go by name", () => {
    const rows = customersForStore(tt).map((row) => ({ ...row, totalSpent: 10, lastOrderAt: 1 }));
    expect(sortCustomers(rows, "spent").map(({ name }) => name)).toEqual(["Ahmed", "Nour", "Omar"]);
    expect(sortCustomers(rows, "recent").map(({ name }) => name)).toEqual(["Ahmed", "Nour", "Omar"]);
  });

  it("the name and city are the newest order's, whatever the input order", () => {
    const moved = liveOrder(NOW, [{}], {
      shipTo: { ...liveOrder(NOW).shipTo, name: "Ahmed S.", city: "Luxor" },
    });
    const rows = customersForStore([...tt].reverse().concat({ order: moved, shipment: moved.shipments[0] }));
    const ahmed = rows.find(({ buyerId }) => buyerId === "acc-ahmed")!;
    expect(ahmed).toMatchObject({ name: "Ahmed S.", city: "Luxor", orders: 3, lastOrderAt: NOW });
    expect(ahmed.firstOrderAt).toBe(placedAtOf("A-10001"));
  });

  it("a customer with only a cancelled order is listed with zero totals", () => {
    const placedAt = NOW - 1000;
    const order = liveOrder(placedAt, [{ status: "cancelled", deliveryFee: 5 }], {
      buyerId: "acc-zed",
      shipTo: { ...liveOrder(placedAt).shipTo, name: "" },
    });
    const rows = customersForStore([...tt, { order, shipment: order.shipments[0] }]);
    expect(rows.find(({ buyerId }) => buyerId === "acc-zed")).toEqual({
      buyerId: "acc-zed",
      name: "Guest",
      city: "Cairo",
      orders: 0,
      units: 0,
      totalSpent: 0,
      firstOrderAt: placedAt,
      lastOrderAt: placedAt,
    });
    const profile = customerProfile([{ order, shipment: order.shipments[0] }], "acc-zed", NOW)!;
    expect(profile.topItems).toEqual([]);
    expect(profile.orderHistory.map(({ status }) => status)).toEqual(["cancelled"]);
  });

  it("a returned order counts for nothing, like a cancelled one", () => {
    const placedAt = NOW - 1000;
    const order = liveOrder(placedAt, [{ status: "returned", deliveryFee: 5 }], { buyerId: "acc-zed" });
    const entries = [{ order, shipment: order.shipments[0] }];
    expect(customersForStore(entries)[0]).toMatchObject({ orders: 0, units: 0, totalSpent: 0 });
    const profile = customerProfile(entries, "acc-zed", NOW)!;
    expect(profile.topItems).toEqual([]);
    expect(profile.orderHistory.map(({ status }) => status)).toEqual(["returned"]);
  });

  it("counts the delivery fee in what was spent", () => {
    const order = liveOrder(NOW, [{ deliveryFee: 5 }]);
    const ahmed = customersForStore([...tt, { order, shipment: order.shipments[0] }]).find(
      ({ buyerId }) => buyerId === "acc-ahmed",
    )!;
    expect(ahmed.totalSpent).toBe(143 + 24 + 5);
  });

  it("an empty store has no customers", () => {
    expect(customersForStore([])).toEqual([]);
  });
});

describe("customerProfile", () => {
  it("profile", () => {
    const profile = customerProfile(tt, "acc-ahmed", NOW)!;
    expect(profile).toMatchObject({ name: "Ahmed", orders: 2, units: 3, totalSpent: 143 });
    expect(profile.orderHistory.map(({ number }) => number)).toEqual(["A-10013", "A-10001"]);
    expect(profile.firstOrderAt).toBe(placedAtOf("A-10001"));
    expect(profile.lastOrderAt).toBe(placedAtOf("A-10013"));
    expect(profile.topItems[0]).toMatchObject({ name: "Kids' digital watch", units: 2 });
    expect(profile.contact).toMatchObject({ line1: "14 Nile Street", city: "Cairo" });
    // each order as it stands now, with this store's part only
    expect(profile.orderHistory[0]).toMatchObject({ status: "placed", units: 2, total: 48 });
    expect(profile.orderHistory[1]).toMatchObject({ status: "delivered", units: 1 });
  });

  it("reads a shipped parcel as delivered once it's due", () => {
    const order = liveOrder(NOW - 1000, [{ status: "shipped", deliverAt: NOW - 1 }]);
    const profile = customerProfile([{ order, shipment: order.shipments[0] }], "acc-ahmed", NOW)!;
    expect(profile.orderHistory[0].status).toBe("delivered");
  });

  it("marks an order Late by the orders page's rule", () => {
    const late = liveOrder(NOW - 2 * 60_000, [{}], { id: "order-late", number: "A-10015" });
    const fresh = liveOrder(NOW - 1000);
    const packedLate = liveOrder(NOW - 3 * 60_000, [{ status: "packed" }], { id: "order-packed", number: "A-10016" });
    const shippedOld = liveOrder(NOW - 4 * 60_000, [{ status: "shipped", deliverAt: NOW + 60_000 }], {
      id: "order-shipped",
      number: "A-10017",
    });
    const entries = [fresh, late, packedLate, shippedOld].map((order) => ({ order, shipment: order.shipments[0] }));
    const history = customerProfile(entries, "acc-ahmed", NOW)!.orderHistory;
    expect(history.map(({ number, isLate }) => [number, isLate])).toEqual([
      ["A-10014", false],
      ["A-10015", true],
      ["A-10016", true],
      ["A-10017", false],
    ]);
  });

  it("privacy: nothing beyond this store's orders", () => {
    const ahmed = customerProfile(tt, "acc-ahmed", NOW)!;
    const nour = customerProfile(tt, "acc-nour", NOW)!;
    const forbidden = ["paymentMethods", "addresses", "payment", "label", "isDefault"];
    [ahmed, nour].forEach((profile) => {
      forbidden.forEach((key) => {
        expect(Object.keys(profile)).not.toContain(key);
        expect(Object.keys(profile.contact)).not.toContain(key);
        // nor anywhere inside it (each order's ship-to too)
        expect(keysDeep(profile)).not.toContain(key);
      });
    });

    const ahmedText = JSON.stringify(ahmed);
    ["Smart Village", "Clear phone case", "A-10007", "Visa ending 4242"].forEach((text) =>
      expect(ahmedText).not.toContain(text),
    );
    const nourText = JSON.stringify(nour);
    ["Power bank", "Talaat Harb", "Work card", "A-10003"].forEach((text) =>
      expect(nourText).not.toContain(text),
    );
    // the input did hold some of it: the test can fail
    expect(JSON.stringify(tt)).toContain("Power bank");
    expect(JSON.stringify(tt)).toContain("Visa ending 4242");
  });

  it("no orders here is null", () => {
    expect(customerProfile(cc, "acc-nour", NOW)).toBeNull();
    expect(customerProfile(tt, "acc-mona", NOW)).toBeNull();
  });
});

it("parseCustomerSort: ?sort=recent, else by spend", () => {
  expect(parseCustomerSort(new URLSearchParams("sort=recent"))).toBe("recent");
  expect(parseCustomerSort(new URLSearchParams("sort=spent"))).toBe("spent");
  expect(parseCustomerSort(new URLSearchParams("sort=name"))).toBe("spent");
  expect(parseCustomerSort(new URLSearchParams())).toBe("spent");
});
