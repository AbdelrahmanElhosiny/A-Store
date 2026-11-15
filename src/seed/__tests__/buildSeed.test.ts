import { describe, expect, it } from "vitest";
import { buildSeed } from "../buildSeed";
import { SEED_IMAGES } from "../images";
import { BuyerAccount, SellerAccount } from "../../features/types";
import { withVariantTotals } from "../../features/variants";
import { notificationsFor, unreadCount } from "../../features/notifications";

describe("buildSeed", () => {
  const seed = buildSeed(0);
  const sellers = seed.accounts.filter(
    (account): account is SellerAccount => account.role === "seller",
  );
  const buyers = seed.accounts.filter(
    (account): account is BuyerAccount => account.role === "buyer",
  );

  it("minimal seed is consistent", () => {
    const storeIds = seed.stores.map(({ id }) => id);
    seed.items.forEach((item) => expect(storeIds).toContain(item.storeId));

    seed.stores.forEach((store) => {
      const owner = sellers.find(({ id }) => id === store.ownerId);
      expect(owner?.storeId).toBe(store.id);
    });

    const slugs = seed.stores.map(({ slug }) => slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    expect(buyers.length).toBeGreaterThan(0);
    buyers.forEach((buyer) => {
      expect(buyer.addresses.filter(({ isDefault }) => isDefault)).toHaveLength(
        1,
      );
      expect(
        buyer.paymentMethods.filter(({ isDefault }) => isDefault),
      ).toHaveLength(1);
    });
  });

  it("counts times back from now", () => {
    const later = buildSeed(1_000_000_000_000);
    expect(later.items[0].createdAt - seed.items[0].createdAt).toBe(
      1_000_000_000_000,
    );
  });

  it("makes new objects every time", () => {
    expect(buildSeed(0)).toEqual(seed);
    expect(buildSeed(0).items[0]).not.toBe(seed.items[0]);
  });

  it("has the full catalogue", () => {
    expect(seed.stores).toHaveLength(4);
    expect(buyers).toHaveLength(3);
    expect(sellers).toHaveLength(4);
    expect(seed.items).toHaveLength(30);
    const perStore = (id: string) =>
      seed.items.filter(({ storeId }) => storeId === id).length;
    expect(perStore("store-tick-tock")).toBe(8);
    expect(perStore("store-carry-co")).toBe(8);
    expect(perStore("store-pocket-signal")).toBe(8);
    expect(perStore("store-hearth-lane")).toBe(6);
    expect(seed.items.filter(({ stockNum }) => stockNum === 0)).toHaveLength(4);
    const lowStockAt = seed.stores[0].lowStockAt;
    expect(
      seed.items.filter(
        ({ stockNum }) => stockNum >= 1 && stockNum <= lowStockAt,
      ).length,
    ).toBeGreaterThanOrEqual(3);
    expect(new Set(seed.items.map(({ id }) => id)).size).toBe(30);
    expect(new Set(seed.items.map(({ sku }) => sku)).size).toBe(30);
  });

  it("every item has a picture that resolves", () => {
    const urls = Object.values(SEED_IMAGES) as string[];
    seed.items.forEach((item) => expect(urls).toContain(item.image));
  });

  it("buyers come ready", () => {
    const now = Date.UTC(2026, 10, 14);
    const dated = buildSeed(now).accounts.filter(
      (account): account is BuyerAccount => account.role === "buyer",
    );
    const today = new Date(now);
    const thisMonth = today.getFullYear() * 12 + today.getMonth() + 1;
    dated.forEach((buyer) => {
      expect(buyer.addresses).toHaveLength(2);
      expect(buyer.addresses.filter(({ isDefault }) => isDefault)).toHaveLength(
        1,
      );
      const cards = buyer.paymentMethods.filter(({ kind }) => kind === "card");
      expect(cards.length).toBeGreaterThanOrEqual(1);
      expect(buyer.paymentMethods.some(({ id }) => id === "cod")).toBe(true);
      cards.forEach((card) => {
        expect(card.expYear! * 12 + card.expMonth!).toBeGreaterThan(thisMonth);
      });
    });
  });

  it("dates are offsets from now", () => {
    const a = 1_000_000_000_000;
    const b = 2_000_000_000_000;
    const first = buildSeed(a).orders;
    const second = buildSeed(b).orders;
    expect(first).toHaveLength(13);
    first.forEach((order, index) => {
      expect(order.placedAt - a).toBe(second[index].placedAt - b);
      expect(a - order.placedAt).toBeGreaterThan(0);
      expect(a - order.placedAt).toBeLessThanOrEqual(25 * 24 * 60 * 60 * 1000);
    });
  });

  it("each store has waiting work", () => {
    seed.stores.forEach((store) => {
      const waiting = seed.orders
        .flatMap(({ shipments }) => shipments)
        .filter(
          ({ storeId, status }) =>
            storeId === store.id &&
            (status === "placed" || status === "packed"),
        );
      expect(waiting.length).toBeGreaterThan(0);
    });
  });

  it("seed orders are internally consistent", () => {
    const itemIds = seed.items.map(({ id }) => id);
    seed.orders.forEach((order) => {
      expect(order.isSeed).toBe(true);
      order.shipments.forEach((shipment) => {
        shipment.lines.forEach((line) => {
          expect(itemIds).toContain(line.itemId);
          const item = seed.items.find(({ id }) => id === line.itemId);
          expect(item?.storeId).toBe(shipment.storeId);
        });
        if (shipment.status === "shipped") {
          expect(shipment.carrier).toBeTruthy();
          expect(shipment.trackingNo).toBeTruthy();
          expect(shipment.deliverAt).toBeUndefined();
        }
        const times = shipment.history.map(({ at }) => at);
        expect([...times].sort((x, y) => x - y)).toEqual(times);
        expect(shipment.history[shipment.history.length - 1].status).toBe(
          shipment.status,
        );
      });
    });
  });

  it("pins the seed ids later phases use", () => {
    const NOW = 1_000_000_000_000;
    const { orders, items, accounts } = buildSeed(NOW);

    const first = orders.find(({ id }) => id === "order-A-10001");
    expect(first?.number).toBe("A-10001");
    expect(orders[orders.length - 1].number).toBe("A-10013");

    const a10002 = orders.find(({ number }) => number === "A-10002");
    expect(a10002?.shipments.map(({ id }) => id)).toContain("ship-A-10002-cc");

    const buyerList = accounts.filter(
      (account): account is BuyerAccount => account.role === "buyer",
    );
    const addressIds = buyerList.flatMap((b) =>
      b.addresses.map(({ id }) => id),
    );
    expect(addressIds).toEqual(
      expect.arrayContaining([
        "addr-ahmed-home",
        "addr-omar-parents",
        "addr-nour-work",
      ]),
    );
    const methodIds = buyerList.flatMap((b) =>
      b.paymentMethods.map(({ id }) => id),
    );
    expect(methodIds).toEqual(
      expect.arrayContaining(["pm-ahmed-4242", "pm-nour-4444", "cod"]),
    );

    const itemIds = items.map(({ id }) => id);
    expect(itemIds).toContain("item-tt-field-watch-38-mm");
    expect(itemIds).toContain("item-ps-65-w-usb-c-charger");

    const skus = (storeId: string) =>
      items.filter((item) => item.storeId === storeId).map(({ sku }) => sku);
    expect(skus("store-tick-tock")).toEqual(
      Array.from({ length: 8 }, (_, i) => `T-00${i + 1}`),
    );
    expect(skus("store-hearth-lane")).toEqual(
      Array.from({ length: 6 }, (_, i) => `H-00${i + 1}`),
    );

    const HOUR = 3_600_000;
    orders.forEach((order) =>
      order.shipments.forEach((shipment) => {
        const times = shipment.history.map(({ at }) => at);
        expect(times[0]).toBe(order.placedAt);
        times.slice(1).forEach((at, i) => expect(at - times[i]).toBe(6 * HOUR));
        const sent = ["shipped", "delivered"].includes(shipment.status);
        expect(Boolean(shipment.carrier)).toBe(sent);
        expect(Boolean(shipment.trackingNo)).toBe(sent);
      }),
    );

    const labelOf = (buyerId: string) => [
      ...new Set(
        orders
          .filter((order) => order.buyerId === buyerId)
          .map(({ payment }) => payment.label),
      ),
    ];
    expect(labelOf("acc-ahmed")).toEqual(["Visa ending 4242"]);
    expect(labelOf("acc-omar")).toEqual(["Cash on delivery"]);
    expect(labelOf("acc-nour")).toEqual(["Visa ending 4242"]);
  });

  it("variant products keep their Phase A totals", () => {
    const expected: Record<string, { options: unknown; variants: [string, string[], number, number, string][]; price: number; stockNum: number }> = {
      "item-tt-leather-watch-strap-20-mm": {
        options: [{ name: "Colour", values: ["Black", "Brown", "Tan"] }],
        variants: [
          ["-v1", ["Black"], 19, 18, "T-007-1"],
          ["-v2", ["Brown"], 19, 14, "T-007-2"],
          ["-v3", ["Tan"], 19, 8, "T-007-3"],
        ],
        price: 19,
        stockNum: 40,
      },
      "item-cc-canvas-tote": {
        options: [
          { name: "Size", values: ["Standard", "Large"] },
          { name: "Colour", values: ["Natural", "Black"] },
        ],
        variants: [
          ["-v1", ["Standard", "Natural"], 29, 10, "C-002-1"],
          ["-v2", ["Standard", "Black"], 29, 7, "C-002-2"],
          ["-v3", ["Large", "Natural"], 35, 5, "C-002-3"],
          ["-v4", ["Large", "Black"], 35, 3, "C-002-4"],
        ],
        price: 29,
        stockNum: 25,
      },
      "item-ps-clear-phone-case": {
        options: [{ name: "Size", values: ["5.8 inch", "6.1 inch", "6.7 inch"] }],
        variants: [
          ["-v1", ["5.8 inch"], 12, 0, "P-005-1"],
          ["-v2", ["6.1 inch"], 12, 35, "P-005-2"],
          ["-v3", ["6.7 inch"], 14, 25, "P-005-3"],
        ],
        price: 12,
        stockNum: 60,
      },
    };
    seed.items.forEach((item) => {
      const want = expected[item.id];
      if (!want) {
        expect(item).not.toHaveProperty("options");
        expect(item).not.toHaveProperty("variants");
        return;
      }
      expect(item.options).toEqual(want.options);
      expect(item.variants).toEqual(
        want.variants.map(([suffix, values, price, stockNum, sku]) => ({
          id: item.id + suffix,
          values,
          price,
          stockNum,
          sku,
        })),
      );
      expect(item).toMatchObject({ price: want.price, stockNum: want.stockNum });
      expect(withVariantTotals(item)).toEqual(item);
    });
    // each call builds its own arrays
    const again = buildSeed(0).items.find(({ id }) => id === "item-cc-canvas-tote")!;
    const tote = seed.items.find(({ id }) => id === "item-cc-canvas-tote")!;
    expect(again.variants).not.toBe(tote.variants);
    expect(again.variants![0]).not.toBe(tote.variants![0]);
    expect(again.options![0].values).not.toBe(tote.options![0].values);
  });

  it("seed variant lines", () => {
    const lineOf = (number: string) =>
      seed.orders.find((order) => order.number === number)!.shipments.flatMap(({ lines }) => lines)
        .find(({ variantId }) => variantId)!;
    const cases: [string, string, string][] = [
      ["A-10002", "item-cc-canvas-tote-v1", "Standard / Natural"],
      ["A-10004", "item-ps-clear-phone-case-v2", "6.1 inch"],
      ["A-10008", "item-tt-leather-watch-strap-20-mm-v2", "Brown"],
    ];
    cases.forEach(([number, variantId, variantLabel]) => {
      const line = lineOf(number);
      expect(line).toMatchObject({ variantId, variantLabel, quantity: 2 });
      const item = seed.items.find(({ id }) => id === line.itemId)!;
      const variant = item.variants!.find(({ id }) => id === variantId)!;
      expect(line.price).toBe(variant.price);
    });
    // no other seed line has a variant
    const withVariant = seed.orders.flatMap(({ shipments }) => shipments.flatMap(({ lines }) => lines))
      .filter(({ variantId }) => variantId);
    expect(withVariant).toHaveLength(3);
  });

  it("store fees", () => {
    expect(seed.stores.map(({ name, deliveryFee, freeDeliveryOver }) => [name, deliveryFee, freeDeliveryOver])).toEqual([
      ["Tick & Tock", 0, null],
      ["Carry Co.", 5, 50],
      ["Pocket Signal", 7, 100],
      ["Hearth Lane", 6, null],
    ]);
    seed.orders.forEach(({ shipments }) =>
      shipments.forEach(({ deliveryFee }) => expect(deliveryFee).toBe(0)),
    );
  });

  it("Omar has the declining test card, and only it declines", () => {
    const now = Date.UTC(2026, 10, 14);
    const dated = buildSeed(now).accounts.filter(
      (account): account is BuyerAccount => account.role === "buyer",
    );
    const omar = dated.find(({ id }) => id === "acc-omar")!;
    expect(omar.paymentMethods.map(({ id }) => id)).toEqual(["pm-omar-4444", "pm-omar-declines", "cod"]);
    const today = new Date(now);
    const months = today.getFullYear() * 12 + today.getMonth() + 14;
    expect(omar.paymentMethods[1]).toEqual({
      id: "pm-omar-declines", kind: "card", brand: "visa", last4: "0002",
      expMonth: (months % 12) + 1, expYear: Math.floor(months / 12),
      holder: "Omar Khaled", nickname: "Declines (test)", isDefault: false, declines: true,
    });
    expect(omar.paymentMethods.find(({ isDefault }) => isDefault)?.id).toBe("cod");
    dated.flatMap(({ paymentMethods }) => paymentMethods)
      .filter(({ id }) => id !== "pm-omar-declines")
      .forEach((method) => expect("declines" in method).toBe(false));
  });

  it("seed reviews line up", () => {
    const now = Date.UTC(2026, 10, 14);
    const dated = buildSeed(now);
    const shipments = dated.orders.flatMap((order) => order.shipments.map((shipment) => ({ order, shipment })));
    expect(dated.reviews).toHaveLength(8);

    const lines = shipments.flatMap(({ shipment }) => shipment.lines.map((line) => ({ shipment, line })));
    const reviewed = lines.filter(({ line }) => line.reviewId !== undefined);
    expect(reviewed).toHaveLength(8);
    reviewed.forEach(({ shipment, line }) => {
      const review = dated.reviews.find(({ id }) => id === line.reviewId);
      expect(review).toMatchObject({ shipmentId: shipment.id, itemId: line.itemId, storeId: shipment.storeId });
    });

    dated.reviews.forEach((review) => {
      const { order, shipment } = shipments.find(({ shipment }) => shipment.id === review.shipmentId)!;
      expect(shipment.status).toBe("delivered");
      expect(review.orderId).toBe(order.id);
      expect(review.buyerId).toBe(order.buyerId);
      expect(review.authorName).toBe(buyers.find(({ id }) => id === order.buyerId)!.name);
      expect(review.createdAt).toBe(order.placedAt + 2 * 86_400_000);
      if (review.reply) expect(review.reply.at).toBe(order.placedAt + 3 * 86_400_000);
    });
    expect(dated.reviews.filter(({ reply }) => reply)).toHaveLength(2);

    expect(dated.reviews.map(({ id, authorName, stars }) => [id, authorName, stars])).toEqual([
      ["rev-A-10001-tt-1", "Ahmed", 5],
      ["rev-A-10002-cc-1", "Omar", 4],
      ["rev-A-10002-hl-1", "Omar", 5],
      ["rev-A-10003-ps-1", "Nour", 3],
      ["rev-A-10004-cc-1", "Ahmed", 4],
      ["rev-A-10005-tt-1", "Omar", 4],
      ["rev-A-10006-hl-2", "Nour", 2],
      ["rev-A-10007-cc-1", "Ahmed", 5],
    ]);
    const lamp = dated.reviews.find(({ id }) => id === "rev-A-10006-hl-2")!;
    expect(lamp.itemId).toBe("item-hl-desk-lamp");
    expect(lamp.reply?.text).toBe("Sorry about that, Nour. A quarter turn on the hinge screw stops the drift.");
  });

  it("notifications start with a few unread", () => {
    const now = Date.UTC(2026, 10, 13, 12);
    const dated = buildSeed(now);
    const counts = Object.fromEntries(dated.accounts.map((account) => [
      account.id, unreadCount(notificationsFor(account, dated.orders, dated.stores, now)),
    ]));
    expect(counts).toEqual({
      "acc-ahmed": 2, "acc-omar": 3, "acc-nour": 1,
      "acc-mona": 2, "acc-karim": 1, "acc-youssef": 1, "acc-laila": 1,
    });
    dated.accounts.forEach((account) =>
      expect(account.notificationsSeenAt).toBe(now - (account.role === "buyer" ? 7 * 86_400_000 : 36 * 3_600_000)));
  });
});
