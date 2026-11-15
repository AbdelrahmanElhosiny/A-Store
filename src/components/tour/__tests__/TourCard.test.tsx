import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "../../../pages/Buy/Home";
import RouterIndex from "../../../routes/Index";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";
import { buildSeed } from "../../../seed/buildSeed";
import { ROUTES } from "../../../constant/routes";
import { TourState } from "../../../features/types";

const home = <><Home /><LocationProbe /></>;
const withTour = (tour?: TourState) => {
  const seed = buildSeed(Date.now());
  return { ...seed, session: { ...seed.session, ...(tour && { tour }) } };
};
const card = () => screen.getByRole("region", { name: "Try the whole flow" });

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("card on a first visit", () => {
  renderWithStore(home);
  const region = within(card());
  expect(region.getByRole("heading", { level: 2, name: "Try the whole flow" })).toBeInTheDocument();
  expect(
    region.getByText("Buy as a shopper, ship it as the store, then watch it arrive. It takes about a minute."),
  ).toBeInTheDocument();
  const list = region.getByRole("list");
  expect(list.tagName).toBe("OL");
  expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "Buy something from Tick & Tock",
    "Switch to selling as Tick & Tock",
    "Pack and ship the order",
    "Switch back to shopping",
    "Watch it arrive",
  ]);
  expect(region.getByRole("button", { name: "Start the tour" })).toBeInTheDocument();
  expect(region.getByRole("button", { name: "Hide the tour" })).toBeInTheDocument();
  expect(region.queryAllByRole("link")).toHaveLength(0);
});

it("sits between the hero and Shop by category", () => {
  renderWithStore(home);
  const headings = screen.getAllByRole("heading", { level: 2 }).map(({ textContent }) => textContent);
  expect(headings.slice(0, 3)).toEqual(["Four small stores, one cart", "Try the whole flow", "Shop by category"]);
});

it("start", async () => {
  const user = userEvent.setup();
  const before = Date.now();
  const { store } = renderWithStore(home);
  await user.click(screen.getByRole("button", { name: "Start the tour" }));
  const tour = store.getState().session.tour;
  expect(tour?.status).toBe("active");
  expect(tour?.status === "active" && tour.startedAt).toBeGreaterThanOrEqual(before);
  expect(screen.queryByRole("heading", { name: "Try the whole flow" })).toBeNull();
});

it("hide", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(home);
  await user.click(screen.getByRole("button", { name: "Hide the tour" }));
  expect(store.getState().session.tour).toEqual({ status: "hidden" });
  expect(screen.queryByRole("region", { name: "Try the whole flow" })).toBeNull();
});

it("done", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(home, { preloadedState: withTour({ status: "done" }) });
  const region = within(card());
  expect(region.getByText("You've seen the whole flow.")).toBeInTheDocument();
  expect(region.getByRole("button", { name: "Hide the tour" })).toBeInTheDocument();
  const before = Date.now();
  await user.click(region.getByRole("button", { name: "Run it again" }));
  const tour = store.getState().session.tour;
  expect(tour?.status).toBe("active");
  const startedAt = tour?.status === "active" ? tour.startedAt : 0;
  expect(startedAt).toBeGreaterThanOrEqual(before);
  expect(startedAt).toBeLessThanOrEqual(Date.now());
});

it("an active or hidden tour has no card", () => {
  renderWithStore(home, { preloadedState: withTour({ status: "active", startedAt: 0 }) });
  expect(screen.queryByRole("region", { name: "Try the whole flow" })).toBeNull();
  cleanup();
  renderWithStore(home, { preloadedState: withTour({ status: "hidden" }) });
  expect(screen.queryByRole("region", { name: "Try the whole flow" })).toBeNull();
});

it("?tour=1 brings it back", async () => {
  const { store } = renderWithStore(home, { route: ROUTES.tour, preloadedState: withTour({ status: "hidden" }) });
  const heading = await screen.findByRole("heading", { name: "Try the whole flow" });
  expect(store.getState().session.tour).toBeUndefined();
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/));
  expect(heading).toHaveFocus();
});

it("?tour=1 during a tour only drops the param", async () => {
  const tour: TourState = { status: "active", startedAt: 5 };
  const { store } = renderWithStore(home, { route: ROUTES.tour, preloadedState: withTour(tour) });
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/));
  expect(store.getState().session.tour).toEqual(tour);
  expect(screen.queryByRole("region", { name: "Try the whole flow" })).toBeNull();
});

// Phase D's useRouteFocus focuses the page's first heading (the hero's) a
// frame or more after the page changes; the card's heading must keep focus.
describe("the footer link from another page", () => {
  beforeEach(() => {
    setViewportWidth(1280);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });
  const frames = (count: number) =>
    new Promise<void>((resolve) => {
      const step = (left: number): void => {
        if (left === 0) resolve();
        else requestAnimationFrame(() => step(left - 1));
      };
      step(count);
    });

  it.each([
    ["a hidden card", { status: "hidden" } as TourState],
    ["a card never hidden", undefined],
    ["a finished tour", { status: "done" } as TourState],
  ])("focuses the card's heading for %s", async (_, tour) => {
    const user = userEvent.setup();
    const { store } = renderWithStore(<><RouterIndex /><LocationProbe /></>, {
      route: ROUTES.cart,
      preloadedState: withTour(tour),
    });
    const footer = within(await screen.findByRole("contentinfo"));
    await user.click(footer.getByRole("link", { name: "Try the whole flow" }));
    const heading = await screen.findByRole("heading", { name: "Try the whole flow" });
    await waitFor(() => expect(heading).toHaveFocus());
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/));
    await frames(10);
    expect(heading).toHaveFocus();
    // the mode switch comes back to "/", not to the param (which would
    // bring a hidden card back on its own)
    expect(store.getState().session.lastPath.buyer).toBe(ROUTES.home);
  });
});
