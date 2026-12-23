import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hydrateFromStorage } from "../../../app/hydrate";
import resetDemoData from "../../../app/resetDemoData";
import type { RootState } from "../../../app/store";
import { ROUTES } from "../../../constant/routes";
import { approveShipmentReturn } from "../../../features/fulfilmentActions";
import type { TourStepId } from "../../../features/tour/stepIds";
import { NO_TOUR, QUIET_MS, showTourFinish } from "../../../features/tour/tourSlice";
import type { TourState } from "../../../features/types";
import RootApp from "../../../layout/RootApp";
import { buildSeed } from "../../../seed/buildSeed";
import { LocationProbe } from "../../../test/LocationProbe";
import { stubLocks } from "../../../test/fakeLocks";
import { renderWithStore } from "../../../test/renderWithStore";
import { startVisitor } from "../../../test/tourVisitor";
import { setViewportWidth } from "../../../test/viewport";
import { takeTour } from "../tourTab";

// The whole app with the tour on top. jsdom has no layout, so every element
// gets a box.

const crash = vi.hoisted(() => ({ isOn: false }));
vi.mock("../TourCard", async (importOriginal) => {
  const { default: Card } = await importOriginal<typeof import("../TourCard")>();
  const { forwardRef } = await import("react");
  return {
    default: forwardRef<HTMLElement, React.ComponentProps<typeof Card>>((props, ref) => {
      if (crash.isOn) throw new Error("the tour broke");
      return <Card {...props} ref={ref} />;
    }),
  };
});

let locks: ReturnType<typeof stubLocks>;
beforeEach(() => {
  crash.isOn = false;
  locks = stubLocks();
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
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(200, 150, 120, 40));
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
const SETTLED_MS = 1_500; // the page has loaded and is idle
const queryDialog = () => screen.queryByRole("dialog", { name: /tour/i });
const dialog = () => screen.findByRole("dialog", { name: /tour/i });
const press = async (name: string) => {
  fireEvent.click(within(await dialog()).getByRole("button", { name }));
};
const card = () => screen.findByRole("region", { name: "Guided tour" }, { timeout: 5_000 });
const pressCard = async (name: string) => {
  fireEvent.click(within(await card()).getByRole("button", { name }));
};
const titled = (title: string) =>
  waitFor(async () => expect(within(await card()).getByRole("heading")).toHaveTextContent(title), { timeout: 5_000 });
const layer = () => document.querySelector("[data-tour-layer]");
const compass = () => screen.getByRole("button", { name: "Guided tour" });

const visit = async (
  { tour = {}, state, route = ROUTES.home, width = 1280 }:
  { tour?: Partial<TourState>; state?: RootState; route?: string; width?: number } = {},
) => {
  setViewportWidth(width);
  const base = state ?? buildSeed(Date.now());
  const result = renderWithStore(<><RootApp /><LocationProbe /></>, {
    preloadedState: { ...base, tour: { ...NO_TOUR, ...base.tour, ...tour } },
    route,
  });
  return { ...result, tour: () => result.store.getState().tour, view: () => result.store.getState().tourView };
};
const PLACE = { step: "pack", startedAt: 1 };
const stateAt = (id: TourStepId) => {
  const visitor = startVisitor();
  visitor.walkTo(id);
  return { state: visitor.store.getState(), route: visitor.world().pathname };
};
const expectNoTrace = () => {
  expect(layer()).toBeNull();
  const { dataset, style } = document.documentElement;
  expect(dataset.touring).toBeUndefined();
  expect(style.getPropertyValue("--tour-toast-bottom")).toBe("");
  expect(style.getPropertyValue("--tour-card-room")).toBe("");
  expect(document.body.style.paddingBottom).toBe("");
};

describe("the popup on a visit", () => {
  it("offers the tour once the page has settled", async () => {
    await visit();
    await wait(700);
    expect(queryDialog()).toBeNull();
    await wait(SETTLED_MS);
    const popup = within(await dialog());
    expect(popup.getAllByRole("button").map(({ textContent }) => textContent).filter(Boolean))
      .toEqual(["Start the tour", "Later", "Don't show again"]);
  });

  it("is on any page", async () => {
    await visit({ route: ROUTES.seller });
    await wait(SETTLED_MS);
    expect(await dialog()).toBeInTheDocument();
  });

  it("names the part an unfinished tour stopped in, also after a reload", async () => {
    await visit({ tour: { place: PLACE } });
    await wait(SETTLED_MS);
    const popup = within(await dialog());
    expect(popup.getByText("Part 3 of 6: Ship it")).toBeInTheDocument();
    expect(popup.getAllByRole("button").map(({ textContent }) => textContent).filter(Boolean))
      .toEqual(["Continue", "Start over", "Later", "Don't show again"]);
  });

  it.each<[string, number, boolean]>([
    ["within the hour", QUIET_MS - 60_000, false],
    ["after an hour", QUIET_MS + 1_000, true],
  ])("after Later or Exit, %s", async (_, ago, isOffered) => {
    await visit({ tour: { place: PLACE, quietSince: Date.now() - ago } });
    await wait(SETTLED_MS);
    expect(queryDialog() !== null).toBe(isOffered);
  });

  it.each<[string, Partial<TourState>]>([
    ["Don't show again", { isMuted: true, place: PLACE }],
    ["a finished tour", { isDone: true }],
    ["a finished tour started again and left", { isDone: true, place: PLACE, quietSince: 0 }],
  ])("never comes after %s", async (_, tour) => {
    await visit({ tour });
    await wait(SETTLED_MS);
    expect(queryDialog()).toBeNull();
  });

  it("is checked once, never again in the visit", async () => {
    const { store } = await visit({ tour: { quietSince: Date.now() } });
    await wait(SETTLED_MS);
    act(() => { store.dispatch(resetDemoData()); });
    expect(store.getState().tour.quietSince).toBeNull();
    fireEvent.click(screen.getAllByRole("link", { name: "Watches" })[0]);
    await wait(5_000);
    expect(queryDialog()).toBeNull();
  });

  it("isn't shown while another tab shows the tour", async () => {
    takeTour(() => {});
    await visit({ tour: { place: PLACE } });
    await wait(SETTLED_MS);
    expect(locks.query).toHaveBeenCalled();
    expect(queryDialog()).toBeNull();
  });

  it("doesn't come over something the visitor has opened already", async () => {
    await visit();
    fireEvent.click(await screen.findByRole("button", { name: "Log in" }));
    await wait(SETTLED_MS);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(queryDialog()).toBeNull();
  });

  it.each(["Later", "Close", "Escape"])("%s keeps it away for an hour", async (way) => {
    const { tour } = await visit({ tour: { place: PLACE } });
    await wait(SETTLED_MS);
    const now = Date.now();
    if (way === "Escape") fireEvent.keyDown(await dialog(), { key: "Escape" });
    else await press(way);
    await waitFor(() => expect(queryDialog()).toBeNull());
    expect(tour()).toMatchObject({ place: PLACE, isMuted: false });
    expect(tour().quietSince).toBeGreaterThanOrEqual(now);
  });

  it("gives the focus back to where the visitor was", async () => {
    await visit();
    const search = await screen.findByRole("searchbox", { name: "Search A-Store" });
    search.focus();
    await wait(SETTLED_MS);
    await press("Later");
    await waitFor(() => expect(queryDialog()).toBeNull());
    expect(search).toHaveFocus();
  });

  it("Don't show again turns it off and keeps the place", async () => {
    const { tour } = await visit({ tour: { place: PLACE } });
    await wait(SETTLED_MS);
    await press("Don't show again");
    await waitFor(() => expect(queryDialog()).toBeNull());
    expect(tour()).toEqual({ ...NO_TOUR, place: PLACE, isMuted: true });
  });
});

describe("the tour button", () => {
  it.each([ROUTES.home, ROUTES.seller])("opens the same choices whatever was dismissed (%s)", async (route) => {
    await visit({ route, tour: { isDone: true, isMuted: true } });
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    expect(await dialog()).toHaveTextContent("Start the tour");
    await press("Later");
    await waitFor(() => expect(queryDialog()).toBeNull());
  });

  it.each(["Later", "Close", "Escape"])("%s saves nothing and gives the focus back", async (way) => {
    const { tour } = await visit({ tour: { place: PLACE, isMuted: true } });
    const button = await screen.findByRole("button", { name: "Guided tour" });
    button.focus();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const before = tour();
    if (way === "Escape") fireEvent.keyDown(await dialog(), { key: "Escape" });
    else await press(way);
    await waitFor(() => expect(queryDialog()).toBeNull());
    expect(tour()).toBe(before);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closed before the page settled, it isn't followed by the popup", async () => {
    await visit();
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Later");
    await wait(SETTLED_MS + 1_000);
    expect(queryDialog()).toBeNull();
  });

  it("the phone's side menu makes way for the dialog", async () => {
    await visit({ width: 390, tour: { isMuted: true } });
    const menuButton = await screen.findByRole("button", { name: "Open menu" });
    fireEvent.click(menuButton);
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Menu" })).getByRole("button", { name: "Guided tour" }));
    expect(await dialog()).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull());
    await press("Later");
    await waitFor(() => expect(queryDialog()).toBeNull());
    expect(menuButton).toHaveFocus();
  });
});

describe("the link in the footer", () => {
  it.each<[string, Partial<TourState>]>([["muted", { isMuted: true }], ["done", { isDone: true }]])(
    "opens the dialog when %s, and cleans the address", async (_, tour) => {
      const { tour: saved } = await visit({ route: ROUTES.tour, tour });
      await wait(SETTLED_MS);
      expect(await dialog()).toBeInTheDocument();
      expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
      const before = saved();
      await press("Later");
      await wait(SETTLED_MS);
      expect(queryDialog()).toBeNull();
      expect(saved()).toBe(before);
    });

  it.each(["Later", "Start the tour"])("doesn't open it again after the visitor has, and pressed %s", async (answer) => {
    const { view } = await visit({ route: ROUTES.tour });
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press(answer);
    await wait(SETTLED_MS + 1_000);
    expect(view().dialog).toBeNull();
    expect(queryDialog()).toBeNull();
  });

  it("works in the middle of a visit, at once", async () => {
    await visit({ route: ROUTES.cart, tour: { isMuted: true } });
    await wait(SETTLED_MS);
    fireEvent.click(await screen.findByRole("link", { name: "Try the whole flow" }));
    await wait(200);
    expect(queryDialog()).not.toBeNull();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
  });
});

describe("taking the tour", () => {
  it("Start begins at the first card", async () => {
    const { tour } = await visit();
    await wait(SETTLED_MS);
    await press("Start the tour");
    await titled("One site, two sides");
    expect(tour()).toMatchObject({ place: { step: "intro-sides" }, quietSince: null });
    await waitFor(() => expect(queryDialog()).toBeNull());
  });

  it("Continue passes over what's done by now", async () => {
    const at = stateAt("arrive");
    const { tour } = await visit(at);
    vi.advanceTimersByTime(40_000);
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("Write a review");
    expect(tour().place).toMatchObject({ step: "review", itemId: at.state.tour.place?.itemId });
  });

  it("Start over makes a new place", async () => {
    const at = stateAt("pack");
    const { tour } = await visit(at);
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Start over");
    await titled("One site, two sides");
    expect(tour().place).toEqual({ step: "intro-sides", startedAt: expect.any(Number) });
    expect(tour().place?.startedAt).not.toBe(at.state.tour.place?.startedAt);
  });

  it("a second press while the dialog fades does nothing", async () => {
    const { tour } = await visit();
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    const popup = within(await dialog());
    const [start, mute] = ["Start the tour", "Don't show again"].map((name) => popup.getByRole("button", { name }));
    fireEvent.click(start);
    fireEvent.click(mute);
    expect(tour().isMuted).toBe(false);
  });

  it("the dialog stays where it is while it fades", async () => {
    await visit({ width: 390 });
    await wait(SETTLED_MS);
    // the tour moves dialogs up on narrow windows, to leave its card room
    const box = (await dialog()).closest(".MuiDialog-container")!;
    const was = box.className;
    await press("Start the tour");
    expect(document.querySelector(".MuiDialog-container")).toBe(box);
    expect(box.className).toBe(was);
  });

  it("Exit keeps the place, is quiet for an hour, and gives the page back", async () => {
    const { tour, view } = await visit(stateAt("todo"));
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("What needs doing");
    const { place } = tour();
    const now = Date.now();
    await pressCard("Exit tour");
    expectNoTrace();
    expect(document.getElementById("main")).toHaveFocus();
    expect(tour().place).toEqual(place);
    expect(tour().quietSince).toBeGreaterThanOrEqual(now);
    expect(view()).toEqual({ dialog: null, mode: "off" });
  });

  it("goes on when the visitor switches sides", async () => {
    await visit(stateAt("to-seller"));
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("Go to the seller side");
    fireEvent.click(screen.getByRole("link", { name: "Switch to selling", hidden: true }));
    await titled("Pick Tick & Tock");
    expect(layer()).toHaveClass("sell");
  });
});

describe("the end", () => {
  it("the last card marks the tour done and says what's left", async () => {
    const at = stateAt("approve-return");
    const { store, tour } = await visit(at);
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("Approve it");
    const order = store.getState().orders.find(({ id }) => id === tour().place?.orderId)!;
    act(() => { store.dispatch(approveShipmentReturn({ orderId: order.id, shipmentId: order.shipments[0].id })); });
    await titled("You've finished the tour");
    expect(tour()).toMatchObject({ isDone: true, place: null });
    const last = await card();
    expect(last).toHaveTextContent("Mona");
    expect(last).toHaveTextContent("Ahmed");
    expect(last).toHaveTextContent("Reset demo data");
    expect(within(last).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Sizes and colours", ROUTES.sellerProductNew],
      ["Drafts", `${ROUTES.sellerProducts}?status=draft`],
      ["Replying to reviews", ROUTES.sellerOrders],
      ["Buy again", ROUTES.accountOrders],
      ["Addresses", ROUTES.accountAddresses],
      ["Cards", ROUTES.accountPayments],
    ]);
    expect(within(last).getByRole("heading")).toHaveFocus();
    await pressCard("Close");
    expectNoTrace();
    expect(document.getElementById("main")).toHaveFocus();
  });

  it("its links close it", async () => {
    const { store } = await visit({ tour: { isDone: true } });
    act(() => { store.dispatch(showTourFinish()); });
    fireEvent.click(within(await card()).getByRole("link", { name: "Drafts" }));
    expectNoTrace();
    expect(screen.getByTestId("location")).toHaveTextContent("/seller/products?status=draft");
  });
});

describe("never stuck", () => {
  const start = async () => {
    const result = await visit(stateAt("todo"));
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("What needs doing");
    return result;
  };

  it("a crash of the tour leaves the page as it was, and it can be started again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { tour, view } = await start();
    const { place } = tour();
    document.body.style.paddingBottom = "120px"; // as at the end of a phone's page
    crash.isOn = true;
    await wait(1_500);
    expectNoTrace();
    expect(view().mode).toBe("off");
    expect(tour().place).toEqual(place);
    // it was on the card, which is gone
    expect(document.getElementById("main")).toHaveFocus();
    crash.isOn = false;
    fireEvent.click(compass());
    await press("Continue");
    await titled("What needs doing");
  });

  it("starting in another tab hides it here and keeps the place", async () => {
    const { tour, view } = await start();
    const before = tour();
    takeTour(() => {});
    await wait(50);
    expectNoTrace();
    expect(view().mode).toBe("off");
    expect(tour()).toBe(before);
    expect(document.getElementById("main")).toHaveFocus();
  });

  it("starting in another tab leaves the focus on the page's own control", async () => {
    await visit(stateAt("to-seller"));
    fireEvent.click(await screen.findByRole("button", { name: "Guided tour" }));
    await press("Continue");
    await titled("Go to the seller side");
    // by role takes seconds here: the whole page under the grey is hidden
    const lit = document.querySelector('[data-tour="mode-switch"]');
    expect(lit).toHaveFocus();
    takeTour(() => {});
    await wait(50);
    expectNoTrace();
    expect(lit).toHaveFocus();
  });

  it("holds the lock only while it shows", async () => {
    await start();
    expect((await locks.query()).held).toHaveLength(1);
    await pressCard("Exit tour");
    await wait(50);
    expect((await locks.query()).held).toHaveLength(0);
  });

  it("a reset in another tab ends it", async () => {
    const { store, view } = await start();
    const { accounts, session, stores, items, orders, reviews } = store.getState();
    act(() => { store.dispatch(hydrateFromStorage({ accounts, session, stores, items, orders, reviews, tour: NO_TOUR })); });
    await wait(50);
    expect(view().mode).toBe("off");
    expectNoTrace();
  });

  // the other tab's cleared storage resets this one the same way
  it("a reset doesn't lose the focus", async () => {
    const { store } = await start();
    act(() => { store.dispatch(resetDemoData()); });
    await wait(50);
    expectNoTrace();
    expect(document.getElementById("main")).toHaveFocus();
  });
});
