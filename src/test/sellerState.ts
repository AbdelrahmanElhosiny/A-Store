import type { RootState } from "../app/store";
import { buildSeed } from "../seed/buildSeed";
import { Order, Shipment } from "../features/types";

// The seed at `now` with one seller signed in (or none).
export const sellerState = (sellerId: string | null, now: number): Partial<RootState> => {
  const seed = buildSeed(now);
  return { ...seed, session: { ...seed.session, sellerId } };
};

// An order placed during the visit (not a seed order): Ahmed buys a Kids'
// digital watch from Tick & Tock at `placedAt`. Each entry of `shipments`
// changes one shipment of the default.
export const liveOrder = (
  placedAt: number,
  shipments: Partial<Shipment>[] = [{}],
  changes: Partial<Order> = {},
): Order => {
  const id = changes.id ?? "order-live";
  return {
    id,
    number: "A-10014",
    buyerId: "acc-ahmed",
    placedAt,
    shipTo: {
      id: "addr-ahmed-home",
      label: "Home",
      name: "Ahmed",
      line1: "14 Nile Street",
      city: "Cairo",
      zipCode: "11511",
      phoneNum: "+20 100 000 0001",
      isDefault: true,
    },
    payment: { kind: "cod", label: "Cash on delivery" },
    shipments: shipments.map((shipment, index) => ({
      id: `ship-${id}-${index}`,
      storeId: "store-tick-tock",
      lines: [
        {
          itemId: "item-tt-kids-digital-watch",
          name: "Kids' digital watch",
          price: 24,
          quantity: 1,
        },
      ],
      status: "placed",
      history: [{ status: "placed", at: placedAt }],
      deliveryFee: 0,
      ...shipment,
    })),
    isSeed: false,
    ...changes,
  };
};
