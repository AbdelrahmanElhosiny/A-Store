import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "../../../app/store";
import { hydrateFromStorage } from "../../../app/hydrate";
import { ROUTES } from "../../../constant/routes";
import { logInAs } from "../../../features/cartActions";
import { shipShipment } from "../../../features/fulfilmentActions";
import { PRODUCT_FILL } from "../../../features/tour/fills";
import type { TourStepId } from "../../../features/tour/stepIds";
import { TOUR_STEPS } from "../../../features/tour/steps";
import { NO_TOUR, hideTour, showTour } from "../../../features/tour/tourSlice";
import RouterIndex from "../../../routes/Index";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { startVisitor } from "../../../test/tourVisitor";
import { setViewportWidth } from "../../../test/viewport";
import TourSpotlight from "../TourSpotlight";

// The spotlight over the real site. jsdom has no layout, so every element
// gets a box; where things end up is tried in Chrome.

// The whole site renders in each of these, slowly when every file runs at once
vi.setConfig({ testTimeout: 20_000 });

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const isHidden = !this.isConnected || this.closest('[style*="display: none"]') !== null;
    return isHidden ? new DOMRect(0, 0, 0, 0) : new DOMRect(200, 150, 120, 40);
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(190);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// in short turns: React only renders at the end of each act
const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(left, 50)); });
  }
};
// Not by role: that works out what's hidden all over the page, many times a
// test. "Screen readers" below finds it by role.
const queryCard = () => document.querySelector<HTMLElement>('[data-tour-layer] section[aria-label="Guided tour"]');
const card = () => {
  const found = queryCard();
  if (!found) throw new Error("the tour's card isn't there");
  return found;
};
const button = (name: string) => within(card()).getByRole("button", { name });
const queryButton = (name: string) => within(card()).queryByRole("button", { name });
const layer = () => document.querySelector<HTMLElement>("[data-tour-layer]")!;
const marked = (name: string) => document.querySelector<HTMLElement>(`[data-tour="${name}"]`)!;
const titled = (title: string) =>
  waitFor(() => expect(within(card()).getByRole("heading")).toHaveTextContent(title), { timeout: 5_000 });
const litMarker = () => layer().dataset.lit;

const openAt = async (
  id: TourStepId,
  opts: { route?: string; width?: number; first?: number; change?: (state: RootState) => RootState } = {},
) => {
  setViewportWidth(opts.width ?? 1280);
  const visitor = startVisitor();
  visitor.walkTo(id);
  visitor.store.dispatch(showTour());
  const state = visitor.store.getState();
  const onExit = vi.fn();
  const { store, unmount } = renderWithStore(
    <><RouterIndex /><TourSpotlight onExit={onExit} /><LocationProbe /></>,
    { preloadedState: opts.change?.(state) ?? state, route: opts.route ?? visitor.world().pathname },
  );
  await wait(opts.first ?? 600);
  return { store, onExit, unmount, visitor, step: () => store.getState().tour.place?.step };
};

describe("moving on", () => {
  it("Next goes on from a look step", async () => {
    const { step } = await openAt("intro-sides");
    await titled("One site, two sides");
    fireEvent.click(button("Next"));
    await titled("The path of an order");
    expect(step()).toBe("intro-order");
  });

  it("a do step goes on when the thing has happened, not on a press", async () => {
    const { store, step, visitor } = await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    const before = store.getState().orders;
    // opens the dialog; nothing is shipped by it
    fireEvent.click(marked("mark-shipped"));
    await wait(1_500);
    expect(litMarker()).toBe("ship-form");
    expect(store.getState().orders).toBe(before);
    expect(step()).toBe("ship");
    act(() => { store.dispatch(shipShipment(visitor.ref(), "Nile Express", "NE123456789")); });
    await titled("See the sale");
    expect(step()).toBe("see-sale");
  });

  it.each<[TourStepId, TourStepId]>([
    ["address-payment", "place-order"],
    ["pack", "ship"],
  ])("a second press on the fading card of %s doesn't skip %s", async (id, following) => {
    const { step, visitor } = await openAt(id);
    const next = await waitFor(() => button("Next"));
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await wait(40);
    expect(next).toBeInTheDocument();
    fireEvent.click(next);
    await wait(800);
    expect(step()).toBe(following);
    expect(litMarker()).toBe(TOUR_STEPS.find(({ id: one }) => one === following)!.trail(visitor.context())[0]);
  });

  it("Exit works on a fading card", async () => {
    const { onExit } = await openAt("intro-sides");
    const exit = button("Exit tour");
    fireEvent.click(button("Next"));
    await wait(40);
    fireEvent.click(exit);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("follows a dialog, and goes back to its opener when it closes", async () => {
    const { step } = await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    fireEvent.keyDown(marked("ship-form"), { key: "Escape" });
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    expect(step()).toBe("ship");
    expect(card()).toBeInTheDocument();
  });

  it("finishes after the last step", async () => {
    const { store } = await openAt("ask-return", { route: ROUTES.home });
    await waitFor(() => expect(queryButton("Skip this step")).not.toBeNull(), { timeout: 5_000 });
    fireEvent.click(button("Skip this step"));
    await wait(300);
    expect(store.getState().tour).toMatchObject({ place: null, isDone: true });
    expect(store.getState().tourView.mode).toBe("finished");
    expect(layer()).toBeNull();
  });

  it("draws nothing once the place is gone", async () => {
    const { store } = await openAt("todo");
    await titled("What needs doing");
    act(() => {
      const { accounts, session, stores, items, orders, reviews } = store.getState();
      store.dispatch(hydrateFromStorage({ accounts, session, stores, items, orders, reviews, tour: NO_TOUR }));
    });
    await wait(200);
    expect(layer()).toBeNull();
    expect(document.documentElement).not.toHaveAttribute("data-touring");
  });
});

describe("Fill form", () => {
  const FILL = "Fill form";
  it.each<TourStepId>(["product-form", "change-price", "search"])(
    "is on %s", async (id) => {
      await openAt(id);
      await waitFor(() => expect(button(FILL)).toBeEnabled());
    });

  it.each<[TourStepId, string]>([["review", "review-form"], ["ask-return", "return-form"]])(
    "is on %s once its dialog is open", async (id, form) => {
      await openAt(id);
      await waitFor(() => expect(queryCard()).not.toBeNull());
      expect(queryButton(FILL)).toBeNull();
      fireEvent.click(marked(litMarker()!));
      await waitFor(() => expect(litMarker()).toBe(form));
      await waitFor(() => expect(button(FILL)).toBeEnabled());
    });

  it.each<TourStepId>(["todo", "add-product", "ship", "place-order", "follow-order", "arrive"])(
    "isn't on %s", async (id) => {
      await openAt(id);
      await waitFor(() => expect(queryCard()).not.toBeNull());
      expect(queryButton(FILL)).toBeNull();
    });

  it("Next waits for the fields", async () => {
    await openAt("review");
    await waitFor(() => expect(litMarker()).toMatch(/^write-review:/));
    fireEvent.click(marked(litMarker()!));
    await waitFor(() => expect(litMarker()).toBe("review-form"));
    expect(queryButton("Next")).toBeNull();
    fireEvent.click(button(FILL));
    await waitFor(() => expect(button("Next")).toBeEnabled());
    expect(queryButton(FILL)).toBeNull();
  });

  it("is on Save it only after a refused save, for what's missing", async () => {
    const { step } = await openAt("product-save");
    await waitFor(() => expect(litMarker()).toBe("product-save"));
    expect(queryButton(FILL)).toBeNull();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My watch" } });
    fireEvent.click(marked("product-save"));
    await waitFor(() => expect(litMarker()).toBe("product-form"));
    // where the form itself goes: its first error
    await waitFor(() => expect(screen.getByLabelText("Description")).toHaveFocus());
    fireEvent.click(await waitFor(() => button(FILL)));
    await waitFor(() => expect(screen.getByLabelText("Price")).toHaveValue(PRODUCT_FILL.price));
    // what the visitor typed stays
    expect(screen.getByLabelText("Name")).toHaveValue("My watch");
    await waitFor(() => expect(queryButton(FILL)).toBeNull());
    expect(step()).toBe("product-save");
  });
});

describe("the wrong account", () => {
  const signedInAs = (sellerId: string | null) => (state: RootState): RootState =>
    ({ ...state, session: { ...state.session, sellerId } });

  it("is changed only by the card's button", async () => {
    const other = startVisitor().store.getState().accounts
      .find(({ id, role }) => role === "seller" && id !== "acc-mona")!;
    const { store } = await openAt("add-product", { change: signedInAs(other.id) });
    await wait(4_000);
    expect(store.getState().session.sellerId).toBe(other.id);
    expect(card()).toHaveTextContent(other.name);
    fireEvent.click(button("Use Mona's store"));
    expect(store.getState().session.sellerId).toBe("acc-mona");
    await titled("Add a product");
    await waitFor(() => expect(litMarker()).toBe("add-product"));
  });

  it("is Ahmed on the buying side", async () => {
    const { store } = await openAt("save-product");
    act(() => { store.dispatch(logInAs("buyer", "acc-nour")); });
    const other = store.getState().session.buyerId;
    if (other === "acc-ahmed") throw new Error("there's no other shopper to try with");
    await waitFor(() => fireEvent.click(button("Use Ahmed's account")));
    expect(store.getState().session.buyerId).toBe("acc-ahmed");
  });
});

describe("nothing to light", () => {
  it("offers Take me there and Skip after 3 seconds", async () => {
    // the right side, but the button is on another page
    const { step } = await openAt("add-product", { route: ROUTES.sellerCustomers });
    expect(queryCard()).toBeNull();
    await wait(1_500);
    expect(queryButton("Take me there")).toBeNull();
    expect(queryButton("Skip this step")).toBeNull();
    await wait(1_500);
    expect(button("Skip this step")).toBeEnabled();
    fireEvent.click(button("Take me there"));
    expect(screen.getByTestId("location")).toHaveTextContent(ROUTES.sellerProducts);
    await waitFor(() => expect(litMarker()).toBe("add-product"));
    expect(step()).toBe("add-product");
  });

  // what a slow page brings in the end
  const turnUp = (name: string) => {
    const late = document.createElement("button");
    late.dataset.tour = name;
    document.querySelector("main")!.append(late);
  };

  it("shows the step with Exit after a second, in reach of Tab", async () => {
    await openAt("add-product", { route: ROUTES.sellerCustomers });
    await wait(900);
    await titled("Add a product");
    expect(card()).toHaveTextContent("Press Add product to make it.");
    expect(within(card()).getAllByRole("button")).toEqual([button("Exit tour"), button("Previous")]);
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(button("Exit tour")).toHaveFocus();
    act(() => turnUp("add-product"));
    await waitFor(() => expect(litMarker()).toBe("add-product"));
    expect(queryButton("Take me there")).toBeNull();
  });

  it("offers no Next for something that isn't there yet", async () => {
    await openAt("todo", { route: ROUTES.sellerCustomers });
    await wait(900);
    expect(within(card()).getAllByRole("button")).toEqual([button("Exit tour"), button("Previous")]);
  });

  it("doesn't flash the centred card when the page takes less than a second", async () => {
    await openAt("add-product", { route: ROUTES.sellerCustomers, first: 400 });
    expect(queryCard()).toBeNull();
    act(() => turnUp("add-product"));
    const seen = new Set<string | undefined>();
    for (let i = 0; i < 40; i += 1) {
      await wait(50);
      if (queryCard()) seen.add(litMarker());
    }
    expect(Array.from(seen)).toEqual(["add-product"]);
  });

  it("offers them at once on the other side of the site", async () => {
    await openAt("return-came", { route: ROUTES.home });
    // the shop has a bell too, but not with this message
    expect(litMarker()).toBeUndefined();
    expect(button("Take me there")).toBeEnabled();
  });

  it("offers no Skip on a step the story needs", async () => {
    await openAt("product-save", { route: ROUTES.sellerCustomers });
    await wait(3_000);
    expect(button("Take me there")).toBeEnabled();
    expect(queryButton("Skip this step")).toBeNull();
  });

  it("doesn't light the same button on another product's page", async () => {
    await openAt("add-to-cart", { route: ROUTES.product("item-tt-smart-watch") });
    expect(marked("add-to-cart")).not.toBeNull();
    await wait(3_000);
    expect(litMarker()).toBeUndefined();
    expect(button("Take me there")).toBeEnabled();
  });

});

describe("scrolled away", () => {
  const scrolledBy = (by: number) => {
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(() => new DOMRect(200, 150 - by, 120, 40));
  };
  const looksForIt = () => vi.mocked(Element.prototype.scrollIntoView).mock.calls.length;

  it.each([["out of the window", 1_000], ["almost out of it", 175]])(
    "a lit part left %s is brought back once the scrolling stops", async (_, by) => {
      await openAt("add-product");
      await titled("Add a product");
      const before = looksForIt();
      for (let at = 100; at <= 500; at += 100) {
        scrolledBy(by + at / 100);
        await wait(100);
      }
      expect(looksForIt()).toBe(before);
      vi.mocked(Element.prototype.scrollIntoView).mockImplementation(() => scrolledBy(0));
      await wait(1_500);
      expect(looksForIt()).toBe(before + 1);
      await titled("Add a product");
      expect(document.querySelector("[data-tour-layer] .hole")).not.toBeNull();
    });

  it("one that can't be brought back is tried once", async () => {
    await openAt("add-product");
    await titled("Add a product");
    const before = looksForIt();
    scrolledBy(1_000);
    await wait(5_000);
    expect(looksForIt()).toBe(before + 1);
    expect(card()).toBeInTheDocument();
  });

  it("one scrolled out of its dialog's own box is brought back", async () => {
    await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    // it has no box at all then: nothing of it shows
    const rects = (formTop: number) => {
      vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
        return new DOMRect(200, this.closest('[data-tour="ship-form"]') ? formTop : 150, 120, 40);
      });
    };
    const { getComputedStyle: real } = window;
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real.call(window, element, pseudo);
      if (element.classList.contains("MuiDialog-paper")) style.overflow = "auto";
      return style;
    });
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    await waitFor(() => expect(document.querySelector("[data-tour-layer] .hole")).not.toBeNull());
    const before = looksForIt();
    rects(500);
    await wait(500);
    expect(document.querySelector("[data-tour-layer] .hole")).toBeNull();
    vi.mocked(Element.prototype.scrollIntoView).mockImplementation(() => rects(150));
    await wait(1_500);
    expect(looksForIt()).toBe(before + 1);
    expect(document.querySelector("[data-tour-layer] .hole")).not.toBeNull();
  });

  it("a part of it is enough, as a long one has to be scrolled", async () => {
    await openAt("add-product");
    await titled("Add a product");
    const before = looksForIt();
    scrolledBy(-(window.innerHeight - 150 - 30));
    await wait(3_000);
    expect(looksForIt()).toBe(before);
  });
});

// The step before had a lit part, so a card without one could pass for
// scrolled away
describe("a card with nothing lit stays", () => {
  const staysFor = async (ms: number) => {
    const shown = card();
    // by the test's clock, which real time moves on too: on a busy machine
    // each wait is longer than it says
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await wait(50);
      expect(queryCard()).toBe(shown);
      expect(shown).not.toHaveClass("leaving");
    }
  };

  it("for the wrong account", async () => {
    const { store } = await openAt("add-product");
    await waitFor(() => expect(litMarker()).toBe("add-product"));
    const other = store.getState().accounts.find(({ id, role }) => role === "seller" && id !== "acc-mona")!;
    act(() => { store.dispatch(logInAs("seller", other.id)); });
    await waitFor(() => expect(button("Use Mona's store")).toBeEnabled());
    await staysFor(2_000);
  });

  it("on the other side of the site, where it's lost at once", async () => {
    await openAt("add-product");
    await waitFor(() => expect(litMarker()).toBe("add-product"));
    fireEvent.click(marked("mode-switch"));
    await waitFor(() => expect(button("Take me there")).toBeEnabled());
    await staysFor(2_000);
  });

  it("while the page is slow, and once the lit part is lost", async () => {
    await openAt("add-product");
    await waitFor(() => expect(litMarker()).toBe("add-product"));
    marked("add-product").removeAttribute("data-tour");
    await waitFor(() => expect(litMarker()).toBeUndefined(), { timeout: 3_000 });
    await waitFor(() => expect(queryCard()).not.toBeNull(), { timeout: 3_000 });
    expect(queryButton("Take me there")).toBeNull();
    // the lost card takes its place 2 s after it came
    await staysFor(1_000);
    await waitFor(() => expect(queryButton("Take me there")).not.toBeNull(), { timeout: 3_000 });
    await staysFor(2_000);
  });
});

describe("leaving", () => {
  it.each<TourStepId>(["intro-sides", "todo", "product-form", "product-save", "log-in", "arrive"])(
    "Exit tour is on %s", async (id) => {
      const { onExit } = await openAt(id);
      await waitFor(() => fireEvent.click(button("Exit tour")));
      expect(onExit).toHaveBeenCalledTimes(1);
    });

  it("leaves nothing behind", async () => {
    // a short window: the lit part and the card don't fit without scrolling
    vi.stubGlobal("innerHeight", 300);
    const { unmount } = await openAt("todo", { width: 390 });
    const { style } = document.documentElement;
    const left = () => [
      style.getPropertyValue("--tour-toast-bottom"),
      style.getPropertyValue("--tour-card-room"),
      document.body.style.paddingBottom,
    ];
    // at the end of a phone's page, the page was made longer for the card
    await waitFor(() => left().forEach((value) => expect(value).toMatch(/^\d+px$/)));
    unmount();
    expect(layer()).toBeNull();
    expect(document.documentElement).not.toHaveAttribute("data-touring");
    expect(left()).toEqual(["", "", ""]);
  });
});

describe("what's blocked", () => {
  it("a look step's lit part can't be pressed", async () => {
    await openAt("todo");
    await titled("What needs doing");
    expect(layer().querySelector(".pane")).not.toBeNull();
  });
  it("a do step's can", async () => {
    await openAt("add-product");
    await titled("Add a product");
    expect(layer().querySelector(".pane")).toBeNull();
  });
});

describe("screen readers", () => {
  it("hear each new step once", async () => {
    await openAt("intro-sides");
    const live = within(layer()).getByRole("status");
    expect(live).toHaveTextContent("One site, two sides");
    fireEvent.click(button("Next"));
    await waitFor(() => expect(live).toHaveTextContent("The path of an order"));
    expect(live.isConnected).toBe(true);
  });

  it("don't hear the countdown", async () => {
    await openAt("arrive");
    const live = within(layer()).getByRole("status");
    const before = live.textContent;
    const text = card().textContent;
    await wait(3_000);
    expect(card().textContent).not.toBe(text);
    expect(live.textContent).toBe(before);
  });

  it("can reach the card while a dialog is open", async () => {
    await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    expect(layer().parentElement).toBe(document.body);
    expect(layer()).not.toHaveAttribute("aria-hidden");
    expect(screen.getByRole("region", { name: "Guided tour" })).toBe(card());
  });

  it("aren't kept in the phone's menu", async () => {
    const { store } = await openAt("open-products", { width: 390 });
    await waitFor(() => expect(litMarker()).toBe("menu-button"));
    fireEvent.click(marked("menu-button"));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    expect(menu).not.toHaveAttribute("aria-modal");
    act(() => { store.dispatch(hideTour()); });
    expect(menu).toHaveAttribute("aria-modal", "true");
  });
});

describe("the keyboard", () => {
  // true when the browser's own Tab was stopped, as the tour moved the focus
  const tab = (shiftKey = false) =>
    !fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", shiftKey });
  const focused = () => document.activeElement as HTMLElement;

  it("goes between the lit part and the card, both ways", async () => {
    await openAt("add-product");
    await waitFor(() => expect(marked("add-product")).toHaveFocus());
    expect(tab()).toBe(true);
    expect(button("Exit tour")).toHaveFocus();
    tab();
    expect(button("Previous")).toHaveFocus();
    tab();
    expect(button("Next")).toHaveFocus();
    tab();
    expect(marked("add-product")).toHaveFocus();
    tab(true);
    expect(button("Next")).toHaveFocus();
  });

  it("goes through a form's fields, then the card", async () => {
    await openAt("product-form");
    await waitFor(() => expect(button("Fill form")).toHaveFocus());
    tab();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    tab();
    expect(screen.getByLabelText("Description")).toHaveFocus();
    screen.getByRole("link", { name: "Cancel" }).focus();
    tab();
    expect(card()).toContainElement(focused());
    tab(true);
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveFocus();
  });

  it("does the same with a dialog open", async () => {
    await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    await waitFor(() => expect(button("Next")).toHaveFocus());
    const seen = new Set<HTMLElement>();
    for (let i = 0; i < 12; i += 1) {
      tab();
      await wait(60);
      expect(marked("ship-form").contains(focused()) || card().contains(focused())).toBe(true);
      seen.add(focused());
    }
    expect(seen).toContain(button("Exit tour"));
    button("Exit tour").focus();
    tab(true);
    expect(marked("ship-form")).toContainElement(focused());
  });

  it("Tab in an open menu doesn't close it", async () => {
    await openAt("new-order");
    await waitFor(() => expect(litMarker()).toBe("bell"));
    fireEvent.click(marked("bell"));
    await waitFor(() => expect(litMarker()).toMatch(/^notification:/));
    await waitFor(() => expect(marked(litMarker()!)).toHaveFocus());
    tab();
    expect(button("Exit tour")).toHaveFocus();
    await wait(500);
    expect(litMarker()).toMatch(/^notification:/);
  });

  it("Esc closes a dialog, not the tour", async () => {
    const { onExit, step } = await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    act(() => within(marked("ship-form")).getByRole<HTMLElement>("textbox").focus());
    fireEvent.keyDown(focused(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(marked("mark-shipped")).toHaveFocus());
    fireEvent.keyDown(focused(), { key: "Escape" });
    await wait(300);
    expect(onExit).not.toHaveBeenCalled();
    expect(step()).toBe("ship");
    expect(card()).toBeInTheDocument();
  });

  it("Esc in the card closes the dialog too", async () => {
    const { onExit, step } = await openAt("ship");
    await waitFor(() => expect(litMarker()).toBe("mark-shipped"));
    fireEvent.click(marked("mark-shipped"));
    await waitFor(() => expect(litMarker()).toBe("ship-form"));
    act(() => button("Exit tour").focus());
    fireEvent.keyDown(focused(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(marked("mark-shipped")).toHaveFocus());
    expect(onExit).not.toHaveBeenCalled();
    expect(step()).toBe("ship");
  });

  it("Esc in the card does nothing without a dialog", async () => {
    const { onExit, step } = await openAt("add-product");
    await waitFor(() => expect(marked("add-product")).toHaveFocus());
    act(() => button("Exit tour").focus());
    fireEvent.keyDown(focused(), { key: "Escape" });
    await wait(500);
    expect(onExit).not.toHaveBeenCalled();
    expect(step()).toBe("add-product");
    expect(button("Exit tour")).toHaveFocus();
  });

  it("typing never loses the focus", async () => {
    await openAt("product-form");
    const field = screen.getByLabelText("Description");
    await waitFor(() => expect(button("Fill form")).toHaveFocus());
    field.focus();
    for (const value of ["A", "A w", "A watch"]) {
      fireEvent.change(field, { target: { value } });
      await wait(1_100);
      expect(field).toHaveFocus();
    }
  });

  it("a press on the grey or the card's text leaves the field focused", async () => {
    await openAt("product-form");
    await waitFor(() => expect(button("Fill form")).toHaveFocus());
    // false: the browser's own focus change was stopped
    expect(fireEvent.mouseDown(layer().querySelector(".grey")!)).toBe(false);
    expect(fireEvent.mouseDown(button("Fill form"))).toBe(false);
  });

  it("goes to the card when there's nothing to press", async () => {
    await openAt("todo");
    await waitFor(() => expect(within(card()).getByRole("heading")).toHaveFocus());
    tab();
    expect(card()).toContainElement(focused());
    for (let i = 0; i < 4; i += 1) {
      tab();
      expect(card()).toContainElement(focused());
    }
  });

  it("wins over the page heading after a new page", async () => {
    await openAt("open-products");
    await waitFor(() => expect(marked("nav:products")).toHaveFocus());
    fireEvent.click(marked("nav:products"));
    await waitFor(() => expect(marked("add-product")).toHaveFocus());
    act(() => {
      const heading = document.querySelector<HTMLElement>("main h2")!;
      heading.tabIndex = -1;
      heading.focus();
    });
    expect(marked("add-product")).toHaveFocus();
  });
});

describe("toasts", () => {
  // Toaster's CSS reads these; which layer it ends up on is tried in Chrome
  it("are told where the card is", async () => {
    await openAt("todo", { width: 390 });
    await titled("What needs doing");
    expect(document.documentElement.dataset.touring).toBe("shown");
    expect(document.documentElement.style.getPropertyValue("--tour-toast-bottom")).toMatch(/^\d+px$/);
  });
});
