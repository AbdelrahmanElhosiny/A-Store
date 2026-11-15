import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../routes/Index";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { liveOrder } from "../../../test/sellerState";
import { setViewportWidth } from "../../../test/viewport";
import { buildSeed } from "../../../seed/buildSeed";
import { ROUTES } from "../../../constant/routes";
import { Order, SessionState, Shipment } from "../../../features/types";

const app = <><RouterIndex /><LocationProbe /></>;
const BUY_HINT = "Log in as Ahmed (or any buyer), add a Tick & Tock item to your cart and check out.";
const NOTE = "Tick & Tock's Auto-ship is paused while the tour runs.";

beforeEach(() => {
  setViewportWidth(1280);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

// The panel reads the real clock, so the tour and T are in the past.
const touring = (session: Partial<SessionState> = {}, shipment?: Partial<Shipment>) => {
  const now = Date.now();
  const seed = buildSeed(now);
  const orders: Order[] = shipment
    ? [...seed.orders, liveOrder(now - 50_000, [shipment], { id: "order-A-10014" })]
    : seed.orders;
  return {
    ...seed,
    orders,
    session: { ...seed.session, tour: { status: "active" as const, startedAt: now - 60_000 }, ...session },
  };
};
const panel = () => screen.findByRole("complementary", { name: "Guided tour" });

it("panel in buyer mode", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(app, { preloadedState: touring() });
  const tour = within(await panel());
  expect(tour.getByRole("heading", { name: "Tour: step 1 of 5" })).toBeInTheDocument();
  const steps = tour.getAllByRole("listitem");
  expect(steps.map((step) => step.textContent)).toEqual([
    "Buy something from Tick & Tock",
    "Switch to selling as Tick & Tock",
    "Pack and ship the order",
    "Switch back to shopping",
    "Watch it arrive",
  ]);
  expect(steps[0]).toHaveAttribute("aria-current", "step");
  expect(tour.getByText(BUY_HINT)).toBeInTheDocument();
  expect(tour.getByRole("link", { name: "Go to Tick & Tock" })).toHaveAttribute("href", "/store/tick-tock");
  expect(tour.getByText(NOTE)).toBeInTheDocument();

  await user.click(tour.getByRole("button", { name: "End tour" }));
  expect(store.getState().session.tour).toBeUndefined();
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
});

it("panel in seller mode", async () => {
  renderWithStore(app, { route: ROUTES.seller, preloadedState: touring({ sellerId: "acc-mona" }, {}) });
  const root = await panel();
  const tour = within(root);
  expect(tour.getByRole("heading", { name: "Tour: step 3 of 5" })).toBeInTheDocument();
  expect(tour.getByRole("link", { name: "Open A-10014" })).toHaveAttribute("href", "/seller/orders/order-A-10014");
  expect(root).toHaveClass("sell");
  // the first two are done, and say so to a screen reader
  const steps = tour.getAllByRole("listitem");
  expect(steps[0]).toHaveTextContent("(done)");
  expect(steps[1]).toHaveTextContent("(done)");
  expect(steps[2]).not.toHaveTextContent("(done)");
  expect(steps[2]).toHaveAttribute("aria-current", "step");
});

// T, shipped 31 s ago: delivered by the clock a second ago
const deliveredT = (): Partial<Shipment> => {
  const now = Date.now();
  return {
    status: "shipped",
    carrier: "Nile Express",
    trackingNo: "NE123456789",
    deliverAt: now - 1_000,
    history: [
      { status: "placed", at: now - 50_000 },
      { status: "packed", at: now - 40_000 },
      { status: "shipped", at: now - 31_000 },
    ],
  };
};
const FINISH = "That's the whole flow: one order, split by store, moved by the seller.";

it("finish", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(app, {
    route: ROUTES.accountOrder("order-A-10014"),
    preloadedState: touring({ buyerId: "acc-ahmed" }, deliveredT()),
  });
  const tour = within(await panel());
  expect(tour.getByText(FINISH)).toBeInTheDocument();
  expect(tour.queryByRole("button", { name: "End tour" })).toBeNull();
  await user.click(tour.getByRole("button", { name: "Close" }));
  expect(store.getState().session.tour).toEqual({ status: "done" });
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
});

it("the finish text stays until Close, in either mode", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(app, {
    route: ROUTES.accountOrder("order-A-10014"),
    preloadedState: touring({ buyerId: "acc-ahmed", sellerId: "acc-mona" }, deliveredT()),
  });
  expect(within(await panel()).getByText(FINISH)).toBeInTheDocument();

  // away from the order page: the arrive check no longer passes on its own
  await user.click(screen.getByRole("link", { name: "A-Store home" }));
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/));
  let tour = within(await panel());
  expect(tour.getByRole("heading", { name: "Tour: all 5 steps done" })).toBeInTheDocument();
  expect(tour.getByText(FINISH)).toBeInTheDocument();
  expect(tour.queryByRole("button", { name: "End tour" })).toBeNull();

  // the seller centre has a layout (and a panel) of its own
  await user.click(screen.getByRole("link", { name: "Switch to selling" }));
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/seller/));
  tour = within(await panel());
  expect(tour.getByText(FINISH)).toBeInTheDocument();
  await user.click(tour.getByRole("button", { name: "Close" }));
  expect(store.getState().session.tour).toEqual({ status: "done" });
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
});

it("a new tour starts unfinished", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(app, {
    route: ROUTES.accountOrder("order-A-10014"),
    preloadedState: touring({ buyerId: "acc-ahmed" }, deliveredT()),
  });
  await user.click(within(await panel()).getByRole("button", { name: "Close" }));
  await user.click(screen.getByRole("link", { name: "A-Store home" }));
  await user.click(await screen.findByRole("button", { name: "Run it again" }));
  expect(store.getState().session.tour?.status).toBe("active");
  const tour = within(await panel());
  expect(tour.getByRole("heading", { name: "Tour: step 1 of 5" })).toBeInTheDocument();
  expect(tour.queryByText(FINISH)).toBeNull();
  expect(tour.getByRole("button", { name: "End tour" })).toBeInTheDocument();
});

it("phones", async () => {
  setViewportWidth(360);
  const user = userEvent.setup();
  renderWithStore(app, { preloadedState: touring() });
  const tour = within(await panel());
  const toggle = tour.getByRole("button", { name: "Tour, step 1 of 5" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(tour.queryByText(BUY_HINT)).toBeNull();
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(tour.getByText(BUY_HINT)).toBeInTheDocument();
  expect(tour.getByRole("link", { name: "Go to Tick & Tock" })).toBeInTheDocument();
});

it("no tour, no panel", async () => {
  renderWithStore(app);
  await screen.findByRole("heading", { name: "Four small stores, one cart" });
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
});

it("starting from the card moves focus to the panel", async () => {
  const user = userEvent.setup();
  renderWithStore(app);
  await user.click(await screen.findByRole("button", { name: "Start the tour" }));
  const tour = within(await panel());
  await waitFor(() => expect(tour.getByRole("heading", { name: "Tour: step 1 of 5" })).toHaveFocus());
});
