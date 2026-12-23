import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "../../../app/store";
import { ROUTES } from "../../../constant/routes";
import { decreaseStock } from "../../../features/itemSlice";
import { packShipment } from "../../../features/fulfilmentActions";
import { TOUR_STEP_IDS, type TourStepId } from "../../../features/tour/stepIds";
import {
  card, cardButton, layer, litMarker, location, marked, openTourAt, press, queryCard, queryCardButton, setUpTourPage,
  title, titled, wait,
} from "../../../test/tourPage";

// Previous looks back at the steps before. It never undoes, redoes or loses
// anything, and the saved place stays where it is.

vi.setConfig({ testTimeout: 20_000 });
beforeEach(setUpTourPage);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DONE = "You've done this one.";
// Everything saved but what any page changes: the last page of each side and
// the products seen
const dataOf = ({ accounts, items, orders, reviews, stores, tour, session }: RootState) =>
  JSON.stringify({ accounts: accounts.map((one) => ({ ...one, recentlyViewed: [] })), items, orders, reviews, stores, tour, who: [session.buyerId, session.sellerId] });
const strip = () => ({
  filled: card().querySelectorAll(".blocks .filled").length,
  all: card().querySelectorAll(".blocks i").length,
  text: card().querySelector(".strip")!.textContent,
});

describe("Previous", () => {
  it("isn't on the first card, and shows the step before on the next", async () => {
    const { store, step } = await openTourAt("intro-sides");
    expect(queryCardButton("Previous")).toBeNull();
    await press("Next");
    await titled("The path of an order");
    const { place } = store.getState().tour;
    await press("Previous");
    await titled("One site, two sides");
    expect(card()).toHaveTextContent(DONE);
    expect(queryCardButton("Previous")).toBeNull();
    expect(store.getState().tour.place).toBe(place);
    await press("Next");
    await titled("The path of an order");
    expect(card()).not.toHaveTextContent(DONE);
    expect(step()).toBe("intro-order");
  });

  it("opens the step's page and comes back to the one the visitor was on", async () => {
    const { step } = await openTourAt("open-product", { route: ROUTES.search("Nile dress") });
    await titled("Open it");
    const was = location();
    await press("Previous");
    await titled("Search for your product");
    expect(location()).toBe(ROUTES.home);
    expect(litMarker()).toBe("site-search");
    // only to look at
    expect(layer().querySelector(".pane")).not.toBeNull();
    expect(queryCardButton("Fill form")).toBeNull();
    expect(step()).toBe("open-product");
    await press("Next");
    await titled("Open it");
    expect(location()).toBe(was);
    expect(layer().querySelector(".pane")).toBeNull();
  });

  it("goes across the sides and back, a step at a time", async () => {
    const { store, step, visitor } = await openTourAt("pack");
    await titled("Pack the order");
    const before = dataOf(store.getState());
    for (const [name, path] of [
      ["You have a new order", ROUTES.sellerOrder(visitor.place().orderId!)],
      ["Back to your store", ROUTES.accountOrder(visitor.place().orderId!)],
      ["Where to follow it", ROUTES.accountOrder(visitor.place().orderId!)],
    ]) {
      await press("Previous");
      await titled(name);
      expect(location()).toBe(path);
      expect(litMarker()).toBeDefined();
    }
    for (const name of ["Back to your store", "You have a new order", "Pack the order"]) {
      await press("Next");
      await titled(name);
    }
    expect(location()).toBe(ROUTES.sellerOrder(visitor.place().orderId!));
    expect(dataOf(store.getState())).toBe(before);
    expect(step()).toBe("pack");
    await press("Next");
    await titled("Ship it");
  });

  // on the way it passes pages that would end the real step
  it.each<TourStepId>(["add-product", "check-out", "see-sale", "open-order"])(
    "goes to the start from %s and back, with nothing changed", async (id) => {
      const { store } = await openTourAt(id);
      await waitFor(() => expect(queryCard()).not.toBeNull());
      const [before, at, name] = [dataOf(store.getState()), location(), title()];
      let steps = 0;
      for (; queryCardButton("Previous"); steps += 1) {
        await press("Previous");
        await wait(500);
        await waitFor(() => expect(queryCard()).not.toBeNull());
        expect(card()).toHaveTextContent(DONE);
        expect(queryCardButton("Take me there")).toBeNull();
      }
      expect(steps).toBe(TOUR_STEP_IDS.indexOf(id));
      expect(title()).toBe("One site, two sides");
      for (; steps > 0; steps -= 1) {
        await press("Next");
        await wait(500);
        await waitFor(() => expect(queryCard()).not.toBeNull());
      }
      expect(title()).toBe(name);
      expect(card()).not.toHaveTextContent(DONE);
      expect(location()).toBe(at);
      expect(dataOf(store.getState())).toBe(before);
    }, 120_000);

  it("shows the card centred at once when the button is gone", async () => {
    await openTourAt("see-sale");
    await titled("See the sale");
    await wait(450);
    fireEvent.click(cardButton("Previous"));
    await wait(700);
    expect(title()).toBe("Ship it");
    expect(litMarker()).toBeUndefined();
    expect(queryCardButton("Take me there")).toBeNull();
    expect(cardButton("Next")).toBeEnabled();
  });

  it("passes over a step that was passed over", async () => {
    const options = {
      options: [{ name: "Strap", values: ["Black"] }],
      variants: [{ id: "item-tour-v1", values: ["Black"], price: 79, stockNum: 5, sku: "T-1" }],
    };
    const { visitor } = await openTourAt("to-shop", {
      change: (state) => ({
        ...state,
        items: state.items.map((item) =>
          item.id === "item-tour" ? { ...item, ...options, price: state.tour.place!.priceWas! } : item),
      }),
    });
    expect(visitor.place().itemId).toBe("item-tour");
    await titled("Go to the shop");
    await press("Previous");
    await titled("Save it");
  });
});

describe("what was typed stays", () => {
  const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it("in an unsaved product, however far back", async () => {
    const { step } = await openTourAt("product-form");
    type("Name", "My watch");
    for (const name of ["Add a product", "Open Products", "What needs doing"]) {
      await press("Previous");
      await titled(name);
      expect(location()).toBe(ROUTES.sellerProductNew);
      expect(litMarker()).toBeUndefined();
    }
    for (const name of ["Open Products", "Add a product", "Fill in the product"]) {
      await press("Next");
      await titled(name);
    }
    expect(screen.getByLabelText("Name")).toHaveValue("My watch");
    expect(litMarker()).toBe("product-form");
    expect(step()).toBe("product-form");
  });

  it("and the form just filled in can be looked at from Save it", async () => {
    await openTourAt("product-form");
    await press("Fill form");
    await press("Next");
    await titled("Save it");
    await press("Previous");
    await titled("Fill in the product");
    expect(litMarker()).toBe("product-form");
    expect(layer().querySelector(".pane")).not.toBeNull();
    await press("Next");
    await titled("Save it");
    await press("Next");
    await titled("Change its price");
  });

  it("in a dialog", async () => {
    await openTourAt("review");
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("review-form"));
    type("Your review (optional)", "Lovely");
    await press("Previous");
    await titled("Watch it arrive");
    expect(litMarker()).toBeUndefined();
    // the dialog can't be seen well enough to close it by mistake
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await press("Next");
    await titled("Write a review");
    expect(litMarker()).toBe("review-form");
    expect(screen.getByLabelText("Your review (optional)")).toHaveValue("Lovely");
  });

  it("in a price cell, without saving it", async () => {
    const { store, step } = await openTourAt("change-price");
    await press("Fill form");
    const { items } = store.getState();
    await press("Previous");
    await titled("Save it");
    expect(location()).toBe(ROUTES.sellerProducts);
    await press("Next");
    await titled("Change its price");
    expect(store.getState().items).toBe(items);
    expect(step()).toBe("change-price");
    await press("Next");
    await waitFor(() => expect(step()).toBe("to-shop"));
    expect(store.getState().items.find(({ id }) => id === "item-tour")?.price).toBe(79);
  });
});

describe("while the site changes underneath", () => {
  it("the real step moves on, and Next walks up to it", async () => {
    const { store, step, visitor } = await openTourAt("pack");
    await press("Previous");
    await titled("You have a new order");
    act(() => { store.dispatch(packShipment(visitor.ref())); });
    await wait(300);
    expect(step()).toBe("ship");
    expect(title()).toBe("You have a new order");
    await press("Next");
    await titled("Pack the order");
    expect(card()).toHaveTextContent(DONE);
    await press("Next");
    await titled("Ship it");
    expect(litMarker()).toBe("mark-shipped");
  });

  it("a step that moved before the one looked at is shown itself", async () => {
    const { store, step } = await openTourAt("check-out");
    await press("Previous");
    await titled("Open the cart");
    act(() => { store.dispatch(decreaseStock([{ itemId: "item-tour", quantity: 12 }])); });
    await titled("Open Products");
    expect(step()).toBe("open-products");
    expect(card()).toHaveTextContent("can't be bought any more");
    expect(card()).not.toHaveTextContent(DONE);
    expect(location()).toBe(ROUTES.cart);
  });
});

describe("the strip's blocks", () => {
  it.each<[TourStepId, number, number, string]>([
    ["intro-order", 2, 3, "Guided tour"],
    ["product-form", 6, 8, "Part 1 of 6 · Open shop"],
    ["search", 3, 11, "Part 2 of 6 · Go shopping"],
    ["ship", 4, 4, "Part 3 of 6 · Ship it"],
    ["see-sale", 1, 6, "Part 4 of 6 · While it travels"],
    ["review", 4, 5, "Part 5 of 6 · It arrives"],
    ["return-to-seller", 1, 3, "Part 6 of 6 · Wrap up"],
  ])("on %s are %i of %i", async (id, filled, all, name) => {
    await openTourAt(id);
    await waitFor(() => expect(queryCard()).not.toBeNull());
    expect(strip()).toMatchObject({ filled, all });
    expect(strip().text).toContain(name);
    expect(strip().text).toContain(`Step ${filled} of ${all}`);
  });

  it("follow the step looked back at, also into the part before", async () => {
    await openTourAt("new-order");
    await waitFor(() => expect(strip()).toMatchObject({ filled: 2, all: 4 }));
    await press("Previous");
    await titled("Back to your store");
    expect(strip()).toMatchObject({ filled: 1, all: 4 });
    await press("Previous");
    await titled("Where to follow it");
    expect(strip()).toMatchObject({ filled: 11, all: 11 });
  });
});

it("Previous and Next stay beside Exit, with the mode switch untouched", async () => {
  const { step } = await openTourAt("to-seller");
  await press("Previous");
  await titled("The plan");
  expect(marked("mode-switch")).toBeInTheDocument();
  expect(Array.from(card().querySelectorAll(".actions button")).map((one) => one.textContent)).toEqual([
    "Exit tour", "Previous", "Next",
  ]);
  expect(step()).toBe("to-seller");
});
