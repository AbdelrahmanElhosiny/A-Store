import { describe, expect, it } from "vitest";
import { STORAGE_KEY, loadState, parseSaved, saveState } from "../persist";
import { buildSeed } from "../../seed/buildSeed";
import { SEED_IMAGES } from "../../seed/images";

describe("saved data", () => {
  it("round-trips the five slices", () => {
    const seed = buildSeed(0);
    expect(saveState(seed)).toBe(true);
    // seed pictures are saved by name, not by their build-specific URL
    const raw = localStorage.getItem(STORAGE_KEY) ?? "";
    expect(raw).toContain('"seed:headphones"');
    expect(raw).not.toContain(SEED_IMAGES.headphones);

    const loaded = loadState();
    expect(loaded).toEqual({ state: seed, droppedOld: false });
    expect(loaded.state?.items[0].image).toBe(SEED_IMAGES.headphones);
  });

  it("keeps user text that starts with seed: as typed", () => {
    const seed = buildSeed(0);
    const item = { ...seed.items[0], name: "seed:mug" };
    const order = {
      ...seed.orders[0],
      shipTo: { ...seed.orders[0].shipTo, line1: "seed:watch" },
    };
    const state = {
      ...seed,
      items: [item, ...seed.items.slice(1)],
      orders: [order, ...seed.orders.slice(1)],
    };
    saveState(state);
    const loaded = loadState().state;
    expect(loaded?.items[0].name).toBe("seed:mug");
    expect(loaded?.orders[0].shipTo.line1).toBe("seed:watch");
    expect(loaded?.items[0].image).toBe(SEED_IMAGES.headphones);
  });

  it("drops a version 1 save and reports it", () => {
    localStorage.setItem(STORAGE_KEY, '{"version":1,"items":[],"users":[]}');
    expect(loadState()).toEqual({ state: undefined, droppedOld: true });
  });

  it("rejects a session whose buyer is missing", () => {
    const seed = buildSeed(0);
    saveState({ ...seed, session: { ...seed.session, buyerId: "acc-gone" } });
    expect(loadState()).toEqual({ state: undefined, droppedOld: true });
  });

  it("rejects a session whose seller is a buyer, and a store without its seller", () => {
    const seed = buildSeed(0);
    saveState({ ...seed, session: { ...seed.session, sellerId: "acc-ahmed" } });
    expect(loadState().droppedOld).toBe(true);

    const orphan = { ...seed.stores[0], ownerId: "acc-ahmed" };
    saveState({ ...seed, stores: [orphan, ...seed.stores.slice(1)] });
    expect(loadState().droppedOld).toBe(true);
  });

  it("drops broken JSON", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadState()).toEqual({ state: undefined, droppedOld: true });
  });

  it("a save made before task 23 loads unchanged", () => {
    const seed = buildSeed(Date.UTC(2026, 10, 13, 12));
    const events = seed.orders.flatMap(({ shipments }) => shipments.flatMap(({ history }) => history));
    expect(events.some((event) => "by" in event)).toBe(false);
    expect(seed.orders.some(({ shipments }) => shipments.some((s) => "returnRequest" in s))).toBe(false);
    saveState(seed);
    const loaded = loadState();
    expect(loaded.droppedOld).toBe(false);
    expect(loaded.state?.orders).toEqual(seed.orders);
  });

  it("keeps a return request and who made each move", () => {
    const seed = buildSeed(0);
    const [first, ...rest] = seed.orders;
    const shipment = {
      ...first.shipments[0],
      status: "return-requested" as const,
      history: [...first.shipments[0].history, { status: "return-requested" as const, at: 5, by: "buyer" as const }],
      returnRequest: { reason: "damaged" as const, note: "Strap torn", at: 5 },
    };
    const orders = [{ ...first, shipments: [shipment, ...first.shipments.slice(1)] }, ...rest];
    saveState({ ...seed, orders });
    expect(loadState()).toEqual({ state: { ...seed, orders }, droppedOld: false });
  });

  it("round-trips reviews", () => {
    const seed = buildSeed(0);
    const reviews = [
      ...seed.reviews,
      { ...seed.reviews[1], id: "rev-new", shipmentId: "ship-x", text: "seed:mug", editedAt: 7 },
    ];
    expect(seed.reviews.some(({ reply }) => reply)).toBe(true);
    saveState({ ...seed, reviews });
    expect(loadState()).toEqual({ state: { ...seed, reviews }, droppedOld: false });
  });

  it("a v2 save without reviews keeps the visitor's data", () => {
    const seed = buildSeed(0);
    const accounts = seed.accounts.map((account) =>
      account.id === "acc-ahmed" ? { ...account, name: "Ahmed K." } : account,
    );
    saveState({ ...seed, accounts });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(saved.version).toBe(2);
    delete saved.reviews;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    const loaded = loadState();
    expect(loaded.droppedOld).toBe(false);
    expect(loaded.state?.reviews).toEqual([]);
    expect(loaded.state?.accounts).toEqual(accounts);
  });

  it("reviews that aren't an array drop the save", () => {
    saveState(buildSeed(0));
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    saved.reviews = { "rev-1": {} };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    expect(loadState()).toEqual({ state: undefined, droppedOld: true });
  });

  it("a save without session.tour loads", () => {
    const seed = buildSeed(0);
    expect("tour" in seed.session).toBe(false);
    saveState(seed);
    const loaded = loadState();
    expect(loaded.droppedOld).toBe(false);
    expect(loaded.state?.session.tour).toBeUndefined();
  });

  it("an active tour round-trips", () => {
    const seed = buildSeed(0);
    const session = { ...seed.session, tour: { status: "active" as const, startedAt: 7 } };
    saveState({ ...seed, session });
    expect(loadState()).toEqual({ state: { ...seed, session }, droppedOld: false });
  });

  it("a malformed tour is dropped, and the rest of the save kept", () => {
    const seed = buildSeed(0);
    const session = { ...seed.session, buyerId: "acc-ahmed" };
    saveState({ ...seed, session });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    for (const tour of [
      { status: "active" },
      { status: "active", startedAt: "7" },
      { status: "paused" },
      "done",
      null,
      [],
    ]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, session: { ...saved.session, tour } }));
      expect(loadState()).toEqual({ state: { ...seed, session }, droppedOld: false });
    }
  });

  it("a hidden or done tour round-trips", () => {
    const seed = buildSeed(0);
    for (const tour of [{ status: "hidden" as const }, { status: "done" as const }]) {
      const session = { ...seed.session, tour };
      saveState({ ...seed, session });
      expect(loadState()).toEqual({ state: { ...seed, session }, droppedOld: false });
    }
  });

  it("parseSaved reads a save, or returns undefined for broken or old data", () => {
    const seed = buildSeed(0);
    saveState(seed);
    expect(parseSaved(localStorage.getItem(STORAGE_KEY) ?? "")).toEqual(seed);
    expect(parseSaved("{")).toBeUndefined();
    expect(parseSaved('{"version":1}')).toBeUndefined();
    expect(parseSaved("null")).toBeUndefined();
  });

  it("starts fresh with nothing saved", () =>
    expect(loadState()).toEqual({ state: undefined, droppedOld: false }));
});
