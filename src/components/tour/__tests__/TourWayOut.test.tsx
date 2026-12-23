import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "../../../app/store";
import { ROUTES } from "../../../constant/routes";
import { hideTour } from "../../../features/tour/tourSlice";
import type { PaymentMethod } from "../../../features/types";
import {
  card, cardButton, layer, litMarker, location, marked, openTourAt, press, queryCard, queryCardButton, setUpTourPage,
  title, titled, wait,
} from "../../../test/tourPage";

// Turns the visitor can take in the middle of a step: a draft, Cancel, a save
// that's refused, Exit with a price filled in, a look back past checkout.
// Each is followed until the tour goes on, or the page is as it was.

vi.setConfig({ testTimeout: 30_000 });
beforeEach(setUpTourPage);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pick = (name: string | RegExp) => fireEvent.click(screen.getByRole("radio", { name }));
const newProducts = (state: RootState, before: RootState) =>
  state.items.filter(({ id }) => !before.items.some((item) => item.id === id));

const openForm = async () => {
  const opened = await openTourAt("product-form");
  await titled("Fill in the product");
  return { ...opened, before: opened.store.getState() };
};

describe("a draft", () => {
  it("chosen in the form isn't ready: Fill form sets Active and keeps the rest", async () => {
    const { store, before } = await openForm();
    type("Name", "My watch");
    await press("Fill form");
    await waitFor(() => expect(cardButton("Next")).toBeEnabled());
    pick("Draft");
    await titled("Set it to Active");
    expect(card()).toHaveTextContent(
      "Drafts aren't in the shop, so a shopper couldn't find it. Pick Active, or press Fill form.");
    expect(litMarker()).toBe("product-form");
    expect(queryCardButton("Next")).toBeNull();
    await press("Fill form");
    await titled("Fill in the product");
    expect(screen.getByRole("radio", { name: "Active" })).toBeChecked();
    expect(screen.getByLabelText("Name")).toHaveValue("My watch");
    await press("Next");
    await titled("Save it");
    await press("Next");
    await titled("Change its price");
    expect(newProducts(store.getState(), before)).toMatchObject([{ name: "My watch", status: "active" }]);
  });

  it("picking Active by hand does too", async () => {
    await openForm();
    await press("Fill form");
    pick("Draft");
    await titled("Set it to Active");
    pick("Active");
    await titled("Fill in the product");
    expect(cardButton("Next")).toBeEnabled();
  });

  it("saved anyway is made active by the card, and the tour goes on with it", async () => {
    const { store, before, step } = await openForm();
    await press("Fill form");
    pick("Draft");
    await titled("Set it to Active");
    fireEvent.click(marked("product-save"));
    await waitFor(() => expect(newProducts(store.getState(), before)).toMatchObject([{ status: "draft" }]));
    await titled("It's saved as a draft");
    expect(card()).toHaveTextContent("Shoppers can't see");
    expect(queryCardButton("Take me there")).toBeNull();
    expect(queryCardButton("Next")).toBeNull();
    expect(cardButton("Make it active")).toHaveAttribute("aria-keyshortcuts", "ArrowRight");
    await press("Make it active");
    await titled("Change its price");
    const [saved, ...others] = newProducts(store.getState(), before);
    expect(others).toEqual([]);
    expect(saved.status).toBe("active");
    expect(step()).toBe("change-price");
    expect(store.getState().tour.place?.itemId).toBe(saved.id);
  });
});

it("Fill form pressed from an option's field keeps the variants it has just made", async () => {
  await openForm();
  fireEvent.click(screen.getByRole("button", { name: "Add option" }));
  await waitFor(() => expect(screen.getByLabelText("Option name")).toBeInTheDocument());
  type("Option name", "Size");
  act(() => screen.getByLabelText("Values, separated by commas").focus());
  type("Values, separated by commas", "S, M");
  await press("Fill form");
  await waitFor(() => expect(cardButton("Next")).toBeEnabled());
  await wait(300);
  expect(screen.getByLabelText(/Price, S$/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Price, M$/)).toBeInTheDocument();
});

describe("the form left without saving", () => {
  const cancel = () => fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  const isOfferedAtOnce = async () => {
    await wait(900); // the page changes and the card fades, well under the 3 seconds
    expect(title()).toBe("Fill in the product");
    expect(card()).toHaveTextContent("Nothing was saved");
    expect(cardButton("Take me there")).toBeEnabled();
    expect(queryCardButton("Skip this step")).toBeNull();
  };

  it.each([["the form", false], ["Save it", true]])("on %s: back to the form, at once", async (_, isAtSave) => {
    const { store, step, before } = await openForm();
    await press("Fill form");
    if (isAtSave) {
      await press("Next");
      await titled("Save it");
    }
    cancel();
    await isOfferedAtOnce();
    expect(step()).toBe("product-form");
    fireEvent.click(cardButton("Take me there"));
    await waitFor(() => expect(litMarker()).toBe("product-form"));
    expect(location()).toBe(ROUTES.sellerProductNew);
    await press("Fill form");
    await press("Next");
    await titled("Save it");
    await press("Next");
    await titled("Change its price");
    expect(newProducts(store.getState(), before)).toHaveLength(1);
  });
});

describe("a price that isn't saved", () => {
  const field = () => screen.getByLabelText<HTMLInputElement>(/^Price, Nile/);
  it.each([["filled in", false], ["typed", true]])("%s goes back when the tour goes away", async (_, isTyped) => {
    const { store, visitor } = await openTourAt("change-price");
    const price = () => store.getState().items.find(({ id }) => id === visitor.place().itemId)!.price;
    await titled("Change its price");
    if (isTyped) {
      act(() => field().focus());
      type(/^Price, Nile/, "60");
    } else await press("Fill form");
    await wait(300);
    expect(field().value).not.toBe("89");
    act(() => {
      store.dispatch({ type: "tour/finishTour" });
      store.dispatch(hideTour());
    });
    expect(layer()).toBeNull();
    act(() => field().blur()); // as Exit does
    await wait(300);
    expect(field()).toHaveValue("89");
    expect(price()).toBe(89);
    // and the cell works as ever
    act(() => field().focus());
    type(/^Price, Nile/, "70");
    act(() => field().blur());
    await waitFor(() => expect(price()).toBe(70));
  });
});

describe("looking back past checkout", () => {
  const cod: PaymentMethod = { id: "cod", kind: "cod", isDefault: false };
  const card1: PaymentMethod = {
    id: "pm-no", kind: "card", brand: "visa", last4: "0002", expMonth: 12, expYear: 2040, holder: "Ahmed",
    isDefault: true, declines: true,
  };
  const change = (state: RootState): RootState => ({
    ...state,
    accounts: state.accounts.map((account) =>
      account.id === "acc-ahmed" && account.role === "buyer" ? { ...account, paymentMethods: [cod, card1] } : account),
  });
  const backAndForth = async () => {
    const here = title();
    for (let i = 0; i < 4; i += 1) {
      await press("Previous");
      await waitFor(() => expect(queryCard()).toHaveTextContent("You've done this one."));
      await wait(400);
      expect(location()).toBe(ROUTES.checkout);
    }
    for (let i = 0; i < 4; i += 1) await press("Next");
    await titled(here!);
  };

  it("keeps the way to pay that was picked", async () => {
    await openTourAt("place-order", { change });
    await titled("Place the order");
    fireEvent.click(screen.getAllByRole("button", { name: "Change" }).slice(-1)[0]);
    pick(/Cash on delivery/);
    await backAndForth();
    expect(screen.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
  });

  it("keeps the declined card's message", async () => {
    await openTourAt("place-order", { change });
    await titled("Place the order");
    await press("Next");
    await titled("Pay another way");
    await backAndForth();
    expect(within(marked("checkout-payment")).getByRole("alert")).toBeInTheDocument();
  });

  it("opens the pages as before when nothing was picked", async () => {
    await openTourAt("place-order", { change });
    await titled("Place the order");
    await press("Previous");
    await titled("Address and payment");
    await press("Previous");
    await waitFor(() => expect(location()).toBe(ROUTES.cart));
  });
});

describe("a save that's refused", () => {
  const isRefused = async () => {
    await titled("Something needs fixing");
    expect(card()).toHaveTextContent("The form marks it in red. Fix it, then press Save.");
    expect(card()).not.toHaveTextContent("Press Save.");
    expect(litMarker()).toBe("product-form");
  };

  it("for a Was price below the price says so until it's fixed", async () => {
    await openForm();
    await press("Fill form");
    type(/^Was price/, "10");
    await press("Next");
    await titled("Save it");
    await press("Next");
    await isRefused();
    await waitFor(() => expect(screen.getByLabelText(/^Was price/)).toHaveFocus());
    // again, unfixed: the same card, and the field is gone to once more, so
    // the browser scrolls it back if the visitor had scrolled away
    await wait(1_000);
    const goneTo = vi.fn();
    screen.getByLabelText(/^Was price/).addEventListener("focus", goneTo);
    await press("Next");
    await wait(500);
    expect(goneTo).toHaveBeenCalledTimes(1);
    await isRefused();
    type(/^Was price/, "120");
    await wait(1_000);
    await press("Next");
    await titled("Change its price");
  });

  it("for a variant without a price or stock is fixed in the form, and saved with its options", async () => {
    const { store, before, step } = await openForm();
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    await waitFor(() => expect(screen.queryByLabelText("Price")).toBeNull());
    type("Name", "My watch");
    type("Description", "It's mine.");
    type("Option name", "Size");
    const values = screen.getByLabelText("Values, separated by commas");
    act(() => values.focus());
    type("Values, separated by commas", "S, M");
    act(() => values.blur());
    await waitFor(() => expect(screen.getByLabelText(/Price, S$/)).toBeInTheDocument());
    await press("Next");
    await titled("Save it");
    await press("Next");
    await isRefused();
    await waitFor(() => expect(screen.getByLabelText(/Price, S$/)).toHaveFocus());
    for (const [label, value] of [[/Price, S$/, "50"], [/Price, M$/, "60"], [/Stock, S$/, "3"], [/Stock, M$/, "2"]] as const)
      type(label, value);
    await wait(1_000);
    await press("Next");
    // each variant has its own price, so there's none to change in the list
    await waitFor(() => expect(step()).toBe("to-shop"));
    expect(newProducts(store.getState(), before)).toMatchObject([{ name: "My watch", variants: [{ price: 50 }, { price: 60 }] }]);
  });
});
