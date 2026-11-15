import { describe, expect, it } from "vitest";
import accountsReducer, { markNotificationsSeen } from "../accountsSlice";
import ordersReducer, {
  approveReturn,
  cancelShipment,
  declineReturn,
  markReturnRequested,
} from "../ordersSlice";
import { NOTIFICATIONS_MAX, notificationsFor, unreadCount } from "../notifications";
import { buildSeed } from "../../seed/buildSeed";
import { liveOrder } from "../../test/sellerState";
import { Account, Order } from "../types";

const NOW = Date.UTC(2026, 10, 13, 12);
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const seed = buildSeed(NOW);
const account = (id: string) => seed.accounts.find((a) => a.id === id)!;
const listFor = (id: string, orders: Order[] = seed.orders, now = NOW, who: Account = account(id)) =>
  notificationsFor(who, orders, seed.stores, now);
const texts = (id: string, orders?: Order[], now?: number) => listFor(id, orders, now).map(({ text }) => text);

const A7 = { orderId: "order-A-10007", shipmentId: "ship-A-10007-cc" };
const A13 = { orderId: "order-A-10013", shipmentId: "ship-A-10013-tt" };
const requested = ordersReducer(seed.orders, markReturnRequested({ ...A7, at: NOW - 2 * HOUR_MS, reason: "changed-mind" }));

describe("notificationsFor", () => {
  it("seed unread counts", () => {
    const counts = Object.fromEntries(seed.accounts.map(({ id }) => [id, unreadCount(listFor(id))]));
    expect(counts).toEqual({
      "acc-ahmed": 2, "acc-omar": 3, "acc-nour": 1,
      "acc-mona": 2, "acc-karim": 1, "acc-youssef": 1, "acc-laila": 1,
    });
  });

  it("Ahmed's list", () => {
    const list = listFor("acc-ahmed");
    expect(list).toHaveLength(8);
    expect(list.slice(0, 2)).toMatchObject([
      { kind: "delivered", text: "Your City backpack was delivered", isUnread: true, href: "/account/orders/order-A-10007" },
      { kind: "shipped", text: "Your City backpack shipped", isUnread: true, href: "/account/orders/order-A-10007" },
    ]);
    expect(list.slice(2).every(({ isUnread }) => !isUnread)).toBe(true);
    expect(list.some(({ href }) => href.endsWith("A-10010") || href.endsWith("A-10013"))).toBe(false);
    expect(list[0].id).toBe(`ship-A-10007-cc:delivered:${list[0].at}`);
  });

  it("Mona's list", () => {
    const list = listFor("acc-mona");
    expect(list).toHaveLength(6);
    expect(list.slice(0, 2)).toMatchObject([
      { kind: "new-order", text: "New order A-10013", href: "/seller/orders/order-A-10013", isUnread: true },
      { kind: "new-order", text: "New order A-10012", href: "/seller/orders/order-A-10012", isUnread: true },
    ]);
    const json = JSON.stringify(list);
    expect(json).not.toContain("Power bank");
    expect(json).not.toContain("Nour");
  });

  it("a timer delivery appears only once it happens", () => {
    const order = liveOrder(NOW - DAY_MS, [{
      status: "shipped",
      history: [
        { status: "placed", at: NOW - DAY_MS },
        { status: "packed", at: NOW - DAY_MS + 20_000 },
        { status: "shipped", at: NOW - 5_000 },
      ],
      carrier: "Nile Express",
      trackingNo: "NE123456789",
      deliverAt: NOW + 5_000,
    }]);
    const orders = [order, ...seed.orders];
    expect(texts("acc-ahmed", orders)).toContain("Your Kids' digital watch shipped");
    expect(texts("acc-ahmed", orders).some((text) => text.includes("Kids' digital watch was delivered"))).toBe(false);
    expect(listFor("acc-ahmed", orders, NOW + 5_000)[0]).toMatchObject({
      text: "Your Kids' digital watch was delivered", at: NOW + 5_000, isUnread: true,
    });
    // Mona, the seller: the order is new; its shipping is not her event
    expect(texts("acc-mona", orders, NOW + 5_000)).toEqual(["New order A-10013", "New order A-10012", "New order A-10014",
      ...texts("acc-mona").slice(2)]);
  });

  it("returns, declines and buyer cancels", () => {
    expect(texts("acc-karim", requested)[0]).toBe("Return requested on A-10007");
    // a request is the buyer's own move: nothing new for Ahmed
    expect(texts("acc-ahmed", requested)).toHaveLength(8);

    const approved = ordersReducer(requested, approveReturn({ ...A7, at: NOW - HOUR_MS, lines: [] }));
    expect(listFor("acc-ahmed", approved)[0]).toMatchObject({
      kind: "return-approved", text: "Carry Co. approved your return of City backpack", href: "/account/orders/order-A-10007",
    });

    const declined = ordersReducer(requested, declineReturn({ ...A7, at: NOW - HOUR_MS, note: "Used" }));
    const ahmed = texts("acc-ahmed", declined);
    expect(ahmed[0]).toBe("Carry Co. declined your return of City backpack");
    expect(ahmed.filter((text) => text === "Your City backpack was delivered")).toHaveLength(1);
    expect(texts("acc-karim", declined).slice(0, 1)).toEqual(["Return requested on A-10007"]);

    const buyerCancel = ordersReducer(seed.orders, cancelShipment({ ...A13, at: NOW - HOUR_MS, lines: [], by: "buyer" }));
    expect(listFor("acc-mona", buyerCancel)[0]).toMatchObject({
      kind: "buyer-cancelled", text: "A-10013 was cancelled by the buyer", href: "/seller/orders/order-A-10013",
    });
    expect(texts("acc-ahmed", buyerCancel)).toHaveLength(8);
    expect(listFor("acc-ahmed", buyerCancel).filter(({ kind }) => kind === "store-cancelled")).toEqual([]);

    const sellerCancel = ordersReducer(seed.orders, cancelShipment({ ...A13, at: NOW - HOUR_MS, lines: [], by: "seller" }));
    expect(texts("acc-mona", sellerCancel)).toEqual(texts("acc-mona"));
    const told = listFor("acc-ahmed", sellerCancel).filter(({ kind }) => kind === "store-cancelled");
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ href: "/account/orders/order-A-10013", isUnread: true });
    expect(told[0].text).toMatch(/^Tick & Tock cancelled .+/);
  });

  it("more lines", () => {
    expect(texts("acc-nour")).toContain("Your Pour-over coffee set and 1 more was delivered");
  });

  it("strictly after seenAt", () => {
    const [first] = listFor("acc-ahmed");
    const seen = { ...account("acc-ahmed"), notificationsSeenAt: first.at };
    const list = listFor("acc-ahmed", seed.orders, NOW, seen);
    expect(list[0]).toMatchObject({ id: first.id, isUnread: false });
    expect(list[1].isUnread).toBe(false);
    expect(unreadCount(list)).toBe(0);
  });

  it(`at most ${NOTIFICATIONS_MAX}`, () => {
    const many = Array.from({ length: 15 }, (_, i) => liveOrder(NOW - (i + 2) * DAY_MS, [{
      status: "delivered",
      history: [
        { status: "placed", at: NOW - (i + 2) * DAY_MS },
        { status: "shipped", at: NOW - (i + 2) * DAY_MS + HOUR_MS },
        { status: "delivered", at: NOW - (i + 2) * DAY_MS + 2 * HOUR_MS },
      ],
    }], { id: `order-many-${i}`, number: `A-2${i}` }));
    const buyer = { ...account("acc-ahmed"), id: "acc-many" };
    const list = notificationsFor(buyer, many.map((o) => ({ ...o, buyerId: "acc-many" })), seed.stores, NOW);
    expect(list).toHaveLength(20);
    expect(list[0].at).toBe(NOW - 2 * DAY_MS + 2 * HOUR_MS);
    list.slice(1).forEach((item, i) => expect(item.at).toBeLessThanOrEqual(list[i].at));
  });
});

describe("markNotificationsSeen", () => {
  it("only moves forward", () => {
    let state = accountsReducer(seed.accounts, markNotificationsSeen({ accountId: "acc-ahmed", at: NOW }));
    state = accountsReducer(state, markNotificationsSeen({ accountId: "acc-ahmed", at: NOW - 1 }));
    expect(state.find(({ id }) => id === "acc-ahmed")!.notificationsSeenAt).toBe(NOW);
    expect(state.find(({ id }) => id === "acc-omar")!.notificationsSeenAt).toBe(NOW - 7 * DAY_MS);
  });

  it("an unknown account is a no-op", () => {
    expect(accountsReducer(seed.accounts, markNotificationsSeen({ accountId: "acc-nope", at: NOW }))).toBe(seed.accounts);
  });
});
