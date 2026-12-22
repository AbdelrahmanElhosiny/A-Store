import { describe, expect, it } from "vitest";
import { mergeIncoming } from "../syncMerge";
import type { PersistedState } from "../persist";
import { buildSeed } from "../../seed/buildSeed";

// as another tab's save arrives: new objects, nothing shared with this tab
const roundTrip = (state: PersistedState): PersistedState => JSON.parse(JSON.stringify(state));

// A-10013's shipment packed, as Tick & Tock does in the other tab
const packedA10013 = (orders: PersistedState["orders"]): PersistedState["orders"] =>
  orders.map((order) =>
    order.number === "A-10013"
      ? {
          ...order,
          shipments: order.shipments.map((shipment) => ({
            ...shipment,
            status: "packed" as const,
            history: [...shipment.history, { status: "packed" as const, at: 30_000, by: "seller" as const }],
          })),
        }
      : order,
  );

describe("mergeIncoming", () => {
  it("takes the other tab's slice when this tab hasn't changed it", () => {
    const base = buildSeed(0);
    const incoming = roundTrip({ ...base, orders: packedA10013(base.orders) });
    const { merged, keptLocal } = mergeIncoming(base, base, incoming);
    expect(merged.orders).toBe(incoming.orders);
    expect(keptLocal).toEqual([]);
  });

  it("keeps this tab's change when the other tab didn't touch that slice", () => {
    const base = buildSeed(0);
    const local = { ...base, items: base.items.slice(1) };
    const incoming = roundTrip({ ...base, orders: packedA10013(base.orders) });
    const { merged, keptLocal } = mergeIncoming(local, base, incoming);
    expect(merged.items).toBe(local.items);
    expect(merged.orders).toBe(incoming.orders);
    expect(keptLocal).toEqual(["items"]);
  });

  it("browsing in one tab keeps the tour's new place from the other", () => {
    const base = buildSeed(0);
    const local = { ...base, session: { ...base.session, lastPath: { ...base.session.lastPath, buyer: "/search" } } };
    const tour = { ...base.tour, place: { step: "intro-sides", startedAt: 7 } };
    const incoming = roundTrip({ ...base, tour });
    const { merged, keptLocal } = mergeIncoming(local, base, incoming);
    expect(merged.session).toBe(local.session);
    expect(merged.tour).toEqual(tour);
    expect(keptLocal).toEqual(["session"]);
  });

  it("the other tab wins when both changed the same slice", () => {
    const base = buildSeed(0);
    const local = { ...base, items: base.items.slice(1) };
    const incoming = roundTrip({ ...base, items: base.items.slice(2) });
    const { merged, keptLocal } = mergeIncoming(local, base, incoming);
    expect(merged.items).toEqual(incoming.items);
    expect(keptLocal).toEqual([]);
  });
});
