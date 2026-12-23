import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TourStepId } from "../../../features/tour/stepIds";
import {
  card, cardButton, layer, litMarker, marked, openTourAt, press, setUpTourPage, titled, wait,
} from "../../../test/tourPage";

// Where the focus starts at a form: on the card's main button, so the arrow
// keys lead through the whole tour. The fields are the visitor's to go to.

vi.setConfig({ testTimeout: 20_000 });
beforeEach(setUpTourPage);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const right = async () => {
  await wait(450);
  return !fireEvent.keyDown(document.activeElement ?? document.body, { key: "ArrowRight" });
};
// what had the focus from now on, as a list
const watchFocus = () => {
  const seen: Element[] = [];
  const note = ({ target }: FocusEvent) => { if (target instanceof Element) seen.push(target); };
  document.addEventListener("focusin", note);
  return () => { document.removeEventListener("focusin", note); return seen; };
};

const FORMS: [TourStepId, string, string, TourStepId][] = [
  ["product-form", "product-form", "Fill form", "product-save"],
  ["change-price", "price", "Fill form", "to-shop"],
  ["search", "site-search", "Fill form", "open-product"],
  ["ship", "ship-form", "Next", "see-sale"],
  ["review", "review-form", "Fill form", "ask-return"],
  ["ask-return", "return-form", "Fill form", "return-to-seller"],
];
const DIALOGS = ["ship-form", "review-form", "return-form"];

describe("at a form", () => {
  it.each(FORMS)("on %s the main button has the focus, and Right does it all", async (id, form, label, following) => {
    const { store, step } = await openTourAt(id);
    const orders = store.getState().orders;
    if (DIALOGS.includes(form)) await right();
    await waitFor(() => expect(litMarker()).toMatch(new RegExp(`^${form}`)));
    await waitFor(() => expect(cardButton(label)).toHaveFocus());
    if (label === "Fill form") {
      const main = cardButton(label);
      expect(await right()).toBe(true);
      await waitFor(() => expect(main).toHaveTextContent("Next"));
      expect(main).toHaveFocus();
      await wait(1_000);
      // filled in, and nothing saved, searched or sent by it
      expect(step()).toBe(id);
      expect(main).toHaveFocus();
      expect(store.getState().orders).toBe(orders);
    }
    expect(await right()).toBe(true);
    await waitFor(() => expect(step()).toBe(following));
  });

  it.each(FORMS.filter(([, form]) => DIALOGS.includes(form)))(
    "on %s the focus doesn't stop in the dialog's fields on its way", async (_, form) => {
      await openTourAt(_);
      await wait(450);
      const seen = watchFocus();
      fireEvent.click(marked(litMarker()!));
      await waitFor(() => expect(litMarker()).toBe(form));
      await waitFor(() => expect(card()).toContainElement(document.activeElement as HTMLElement));
      expect(seen().filter((element) => element.closest(`[data-tour="${form}"]`))).toEqual([]);
    });

  it("Fill form by mouse puts the focus on the main button, and saves no price", async () => {
    const { store, visitor, step } = await openTourAt("change-price");
    const id = visitor.store.getState().tour.place!.itemId;
    const price = () => store.getState().items.find((item) => item.id === id)!.price;
    const field = screen.getByLabelText(/^Price, Nile/);
    act(() => field.focus());
    await press("Fill form");
    expect(cardButton("Next")).toHaveFocus();
    await wait(1_000);
    expect(price()).toBe(89);
    expect(field).toHaveValue("79");
    expect(step()).toBe("change-price");
    await press("Next");
    await waitFor(() => expect(price()).toBe(79));
  });
});

it("Fill form from an empty field isn't undone by leaving that field", async () => {
  await openTourAt("product-form");
  await titled("Fill in the product");
  act(() => screen.getByLabelText("Description").focus());
  await press("Fill form");
  await waitFor(() => expect(cardButton("Next")).toHaveFocus());
  await wait(500);
  expect(cardButton("Next")).toBeEnabled();
});

describe("a field the visitor went to", () => {
  it("has its own arrows, also once the tour has filled it in", async () => {
    const { step } = await openTourAt("change-price");
    await waitFor(() => expect(cardButton("Fill form")).toHaveFocus());
    await press("Fill form");
    const field = screen.getByLabelText(/^Price, Nile/);
    fireEvent.mouseDown(field);
    act(() => field.focus());
    expect(await right()).toBe(false);
    await wait(500);
    expect(field).toHaveFocus();
    expect(step()).toBe("change-price");
  });

  it("keeps the focus while they type, also when the light is drawn again", async () => {
    await openTourAt("product-form");
    await waitFor(() => expect(cardButton("Fill form")).toHaveFocus());
    const field = screen.getByLabelText("Name");
    act(() => field.focus());
    for (const value of ["M", "My", "My watch"]) {
      fireEvent.change(field, { target: { value } });
      await wait(700);
      expect(field).toHaveFocus();
    }
    // scrolled away from the lit part: it's faded out and drawn again there
    const measure = vi.mocked(Element.prototype.getBoundingClientRect);
    const was = measure.getMockImplementation()!;
    measure.mockImplementation(function (this: Element) {
      return this.isConnected ? new DOMRect(200, -5_000, 120, 40) : new DOMRect(0, 0, 0, 0);
    });
    fireEvent.scroll(window);
    await wait(1_500);
    measure.mockImplementation(was);
    fireEvent.scroll(window);
    await wait(1_500);
    expect(layer()).not.toBeNull();
    expect(field).toHaveFocus();
  });

  it("keeps it when typing began before the card was there", async () => {
    await openTourAt("review");
    await press("Next");
    const text = await screen.findByRole("textbox", { name: /Your review/ });
    act(() => text.focus());
    fireEvent.input(text, { target: { value: "Good" } });
    await waitFor(() => expect(litMarker()).toBe("review-form"));
    await wait(500);
    expect(text).toHaveFocus();
  });
});

it("a problem at checkout, whose main button is off, starts in what's lit", async () => {
  await openTourAt("place-order", {
    change: (state) => ({
      ...state,
      accounts: state.accounts.map((account) =>
        account.id === "acc-ahmed" && account.role === "buyer" ? { ...account, addresses: [] } : account),
    }),
  });
  await titled("Add an address");
  expect(cardButton("Next")).toBeDisabled();
  await waitFor(() => expect(marked("checkout-address")).toContainElement(document.activeElement as HTMLElement));
  expect(within(card()).queryByRole("button", { name: "Fill form" })).toBeNull();
});
