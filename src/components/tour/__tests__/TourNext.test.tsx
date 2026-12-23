import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logInAs } from "../../../features/cartActions";
import { effectiveStatus } from "../../../features/shipmentStatus";
import { PRODUCT_FILL } from "../../../features/tour/fills";
import type { TourStepId } from "../../../features/tour/stepIds";
import type { BuyerAccount } from "../../../features/types";
import { ROUTES } from "../../../constant/routes";
import {
  cardButton, layer, litMarker, marked, openTourAt, press, queryCard, queryCardButton, setUpTourPage, title, titled, wait,
} from "../../../test/tourPage";

// Next on every card, and Fill form: the whole tour can be taken with
// the mouse alone.

vi.setConfig({ testTimeout: 20_000 });
beforeEach(setUpTourPage);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const FILL = "Fill form";
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("the product page is one step", () => {
  it("Fill form fills in the whole page and becomes Next, which goes on to Save", async () => {
    const { store, step } = await openTourAt("product-form");
    await titled("Fill in the product");
    expect(litMarker()).toBe("product-form");
    expect(queryCardButton("Next")).toBeNull();
    const main = cardButton(FILL);
    await press(FILL);
    // the visitor stays and sees it filled in; the button is the same one
    await waitFor(() => expect(cardButton("Next")).toBe(main));
    await wait(1_000);
    expect(step()).toBe("product-form");
    expect(litMarker()).toBe("product-form");
    expect(screen.getByLabelText("Name")).toHaveValue(PRODUCT_FILL.name);
    expect(screen.getByLabelText("Description")).toHaveValue(PRODUCT_FILL.description);
    expect(screen.getByLabelText("Price")).toHaveValue(PRODUCT_FILL.price);
    expect(screen.getByLabelText("Stock")).toHaveValue(PRODUCT_FILL.stockNum);
    expect(screen.getByAltText("Preview of the picked picture")).toHaveAttribute("src", PRODUCT_FILL.image);
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("product-save"));
    await press("Next");
    await titled("Change its price");
    expect(store.getState().items.filter(({ name }) => name === PRODUCT_FILL.name)).toHaveLength(1);
  });

  it("typed by hand, it's Next once the four fields are ready, and nothing moves by itself", async () => {
    const { step } = await openTourAt("product-form");
    await titled("Fill in the product");
    const shown = queryCard();
    for (const [label, value] of [["Name", "My watch"], ["Description", "It's mine."], ["Price", "50"]]) {
      type(label, value);
      await wait(200);
      expect(cardButton(FILL)).toBeEnabled();
    }
    type("Stock", "3");
    await waitFor(() => expect(cardButton("Next")).toBeEnabled());
    await wait(1_500);
    expect(queryCard()).toBe(shown);
    expect(step()).toBe("product-form");
    // emptied again, or wrong
    type("Price", "");
    await waitFor(() => expect(cardButton(FILL)).toBeEnabled());
    type("Price", "abc");
    await wait(200);
    expect(cardButton(FILL)).toBeEnabled();
    type("Price", "50");
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("product-save"));
  });

  it("Fill keeps what the visitor typed", async () => {
    await openTourAt("product-form");
    await titled("Fill in the product");
    type("Name", "My watch");
    await press(FILL);
    await waitFor(() => expect(cardButton("Next")).toBeEnabled());
    expect(screen.getByLabelText("Name")).toHaveValue("My watch");
    expect(screen.getByLabelText("Price")).toHaveValue(PRODUCT_FILL.price);
  });

  it("the form's own Save works too", async () => {
    const { step } = await openTourAt("product-form");
    await titled("Fill in the product");
    // refused: the step and the light stay
    fireEvent.click(marked("product-save"));
    await wait(500);
    expect(step()).toBe("product-form");
    expect(litMarker()).toBe("product-form");
    type("Name", "My watch");
    type("Description", "It's mine.");
    type("Price", "50");
    type("Stock", "3");
    fireEvent.click(marked("product-save"));
    await titled("Change its price");
  });

  it("isn't stuck with options, where the price and stock have no field", async () => {
    const { step } = await openTourAt("product-form");
    await titled("Fill in the product");
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    await waitFor(() => expect(screen.queryByLabelText("Price")).toBeNull());
    type("Name", "My watch");
    type("Description", "It's mine.");
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("product-save"));
    // refused, as the option has no name: the whole form is there to put it right
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("product-form"));
    expect(step()).toBe("product-save");
    fireEvent.click(screen.getByRole("button", { name: /^Remove option/ }));
    await waitFor(() => expect(screen.getByLabelText("Price")).toBeInTheDocument());
    await press(FILL);
    await press("Next");
    await titled("Change its price");
  });
});

describe("without the keyboard", () => {
  it("Next saves the price, once there's a new one", async () => {
    const { store, step, visitor } = await openTourAt("change-price");
    const price = () => store.getState().items.find(({ id }) => id === visitor.place().itemId)!.price;
    await titled("Change its price");
    expect(queryCard()).toHaveTextContent("press Next or Enter");
    expect(queryCardButton("Next")).toBeNull();
    await press(FILL);
    await wait(500);
    expect(price()).toBe(89);
    await press("Next");
    expect(price()).toBe(79);
    await titled("Go to the shop");
    expect(step()).toBe("to-shop");
  });

  it("Enter still saves it", async () => {
    const { step } = await openTourAt("change-price");
    await press(FILL);
    fireEvent.keyDown(screen.getByLabelText(/^Price, Nile/), { key: "Enter" });
    await waitFor(() => expect(step()).toBe("to-shop"));
  });

  it("Next searches, once something is typed", async () => {
    const { step } = await openTourAt("search");
    await titled("Search for your product");
    expect(queryCardButton("Next")).toBeNull();
    await press(FILL);
    expect(step()).toBe("search");
    await press("Next");
    await waitFor(() => expect(step()).toBe("open-product"));
  });

  it.each([["a computer", 1280], ["a phone", 390]])(
    "the whole tour, by the card's buttons alone, on %s", async (_, width) => {
      const { store, step } = await openTourAt("intro-sides", { width });
      const before = store.getState();
      let presses = 0;
      while (step() !== undefined && presses < 90) {
        presses += 1;
        await wait(450);
        await waitFor(() => expect(queryCard()).not.toBeNull(), { timeout: 6_000 });
        const main = queryCardButton("Next") ?? queryCardButton(FILL);
        if (!main) throw new Error(`no Next on ${step()}: ${title()}`);
        if (main.disabled) await wait(1_000); // the parcel is on its way
        else fireEvent.click(main);
      }
      const after = store.getState();
      expect(after.tour).toMatchObject({ place: null, isDone: true });
      expect(after.items).toHaveLength(before.items.length + 1);
      expect(after.orders).toHaveLength(before.orders.length + 1);
      expect(after.reviews).toHaveLength(before.reviews.length + 1);
      const order = after.orders.find(({ id }) => !before.orders.some((one) => one.id === id))!;
      expect(effectiveStatus(order.shipments[0], Date.now())).toBe("returned");
    }, 120_000);
});

describe("Next on a step to do", () => {
  it("presses one lit part at a time, and goes on when it has happened", async () => {
    const { store, step } = await openTourAt("ship");
    const { orders } = store.getState();
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    expect(step()).toBe("ship");
    expect(store.getState().orders).toBe(orders);
    await press("Next");
    await titled("See the sale");
  });

  it("opens the product, not its heart", async () => {
    const { step } = await openTourAt("open-product", { route: ROUTES.search("Nile dress watch") });
    await waitFor(() => expect(litMarker()).toMatch(/^product-card:/));
    await press("Next");
    await waitFor(() => expect(step()).toBe("save-product"));
  });

  it("goes on from Watch it arrive, and the review then waits with the parcel's line lit", async () => {
    const { step, visitor } = await openTourAt("arrive");
    await titled("Watch it arrive");
    await press("Next");
    await titled("Write a review");
    expect(step()).toBe("review");
    const tracker = `tracker:${visitor.ref().shipmentId}`;
    await wait(4_000);
    expect(litMarker()).toBe(tracker);
    expect(queryCard()).toHaveTextContent("wait for the parcel");
    expect(cardButton("Next")).toBeDisabled();
    expect(queryCardButton("Take me there")).toBeNull();
    await wait(30_000);
    expect(litMarker()).toMatch(/^write-review:/);
    expect(cardButton("Next")).toBeEnabled();
  });

  it("is off while checkout has something to put right", async () => {
    await openTourAt("place-order", {
      change: (state) => ({
        ...state,
        accounts: state.accounts.map((account) =>
          account.id === "acc-ahmed" ? { ...(account as BuyerAccount), addresses: [] } : account),
      }),
    });
    await titled("Add an address");
    expect(cardButton("Next")).toBeDisabled();
  });

  it("isn't there for the wrong account, or with nothing lit", async () => {
    const { store } = await openTourAt("add-product");
    act(() => { store.dispatch(logInAs("seller", "acc-karim")); });
    await waitFor(() => expect(cardButton("Use Mona's store")).toBeEnabled());
    expect(queryCardButton("Next")).toBeNull();
    fireEvent.click(cardButton("Use Mona's store"));
    marked("add-product")?.removeAttribute("data-tour");
    await waitFor(() => expect(cardButton("Take me there")).toBeEnabled(), { timeout: 6_000 });
    expect(queryCardButton("Next")).toBeNull();
  });
});

describe("a double press", () => {
  it("places one order and stays on the step after", async () => {
    const { store, step } = await openTourAt("place-order");
    const { length } = store.getState().orders;
    await wait(450);
    const next = cardButton("Next");
    fireEvent.click(next);
    fireEvent.click(next);
    await titled("Where to follow it");
    expect(store.getState().orders).toHaveLength(length + 1);
    expect(step()).toBe("follow-order");
  });

  it("on Fill form doesn't press the Next it becomes", async () => {
    const { step } = await openTourAt("product-form");
    await titled("Fill in the product");
    await wait(450);
    const main = cardButton(FILL);
    fireEvent.click(main);
    await waitFor(() => expect(main).toHaveTextContent("Next"));
    fireEvent.click(main);
    // Enter held down on it does nothing either
    expect(fireEvent.keyDown(main, { key: "Enter", repeat: true })).toBe(false);
    await wait(500);
    expect(step()).toBe("product-form");
    await press("Next");
    await waitFor(() => expect(step()).toBe("product-save"));
  });

  // the second press lands on the next card, already in the same place
  it.each<[TourStepId, TourStepId]>([["pack", "ship"], ["todo", "open-products"]])(
    "on %s doesn't act on %s", async (id, following) => {
      const { step } = await openTourAt(id);
      await wait(450);
      const first = cardButton("Next");
      fireEvent.click(first);
      const start = Date.now();
      while (Date.now() - start < 350) {
        await act(async () => { await vi.advanceTimersByTimeAsync(10); });
        const again = queryCard() && queryCardButton("Next");
        if (again && again !== first) fireEvent.click(again);
      }
      await wait(500);
      expect(step()).toBe(following);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(within(layer()).getByRole("heading")).toBeInTheDocument();
    });
});
