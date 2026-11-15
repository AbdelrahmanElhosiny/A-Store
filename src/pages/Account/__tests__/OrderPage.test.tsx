import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import OrderPage from "../OrderPage";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { renameBuyer } from "../../../features/accountsSlice";
import { markPacked, markShipped } from "../../../features/ordersSlice";
import { returnClosesAt } from "../../../features/returns";
import { Order } from "../../../features/types";
import { formatDay } from "../../../utils/formatWhen";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const page = (
  <Routes>
    <Route path={`${ROUTES.account}/${ROUTE_PATTERNS.accountOrder}`} element={<OrderPage />} />
  </Routes>
);

// the seed at the page's own time, plus any fixture orders
const renderOrder = (
  buyerId: string,
  pick: (orders: Order[]) => Order | string,
  { extra = [] as Order[], state = undefined as unknown } = {},
) => {
  const seed = buildSeed(Date.now());
  const orders = [...seed.orders, ...extra];
  const picked = pick(orders);
  const id = typeof picked === "string" ? picked : picked.id;
  const rendered = renderWithStore(page, {
    routerEntries: [{ pathname: ROUTES.accountOrder(id), state }],
    preloadedState: { ...seed, orders, session: { ...seed.session, buyerId } },
  });
  return { ...rendered, order: typeof picked === "string" ? null : picked };
};
const byNumber = (number: string) => (orders: Order[]) =>
  orders.find((o) => o.number === number)!;

// one shipment's card, found by its "From <store>" heading
const card = (store: string) =>
  within(screen.getByRole("heading", { name: `From ${store}` }).closest("article")!);
const currentStep = (store: string) =>
  card(store)
    .getAllByRole("listitem")
    .find((step) => step.getAttribute("aria-current") === "step");

it("shows each shipment of Omar's A-10011 on its own card", () => {
  const { order } = renderOrder("acc-omar", byNumber("A-10011"));
  expect(screen.getByRole("heading", { name: "Order A-10011", level: 2 })).toBeInTheDocument();
  expect(document.title).toBe("Order A-10011 · A-Store");

  expect(card("Carry Co.").getByText("Order placed, waiting for the store")).toBeInTheDocument();
  expect(currentStep("Carry Co.")).toHaveTextContent("Placed");
  expect(card("Carry Co.").getByRole("link", { name: "Carry Co." })).toHaveAttribute("href", ROUTES.store("carry-co"));

  expect(card("Hearth Lane").getByText("Being packed by Hearth Lane")).toBeInTheDocument();
  expect(currentStep("Hearth Lane")).toHaveTextContent("Packed");

  expect(screen.getByText("8 Corniche Road")).toBeInTheDocument();
  expect(screen.getByText(order!.payment.label)).toBeInTheDocument();
  expect(screen.getByText("Being packed")).toBeInTheDocument();
});

it("A-10008: one parcel on its way, one delivered", () => {
  renderOrder("acc-omar", byNumber("A-10008"));
  expect(card("Pocket Signal").getByText("On its way")).toBeInTheDocument();
  expect(card("Pocket Signal").getByText(/^(Nile Express|Delta Post) · (NE|DP)\d{9}$/)).toBeInTheDocument();
  expect(currentStep("Pocket Signal")).toHaveTextContent("Shipped");
  expect(card("Tick & Tock").getByText(/^Delivered \w{3} \d{1,2}, \d{2}:\d{2}$/)).toBeInTheDocument();
  expect(currentStep("Tick & Tock")).toHaveTextContent("Delivered");
});

it("ticks only while a delivery is pending", () => {
  vi.useFakeTimers();
  const seed = buildSeed(Date.now());
  const base = seed.orders.find((o) => o.number === "A-10009")!; // Nour's, shipped
  const parcel: Order = {
    ...base,
    id: "order-fixture",
    number: "A-10020",
    shipments: [{ ...base.shipments[0], deliverAt: Date.now() + 2000 }],
  };
  renderOrder("acc-nour", () => parcel, { extra: [parcel] });
  expect(card("Tick & Tock").getByText("On its way")).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(2000); });
  expect(card("Tick & Tock").getByText(/^Delivered /)).toBeInTheDocument();
  expect(currentStep("Tick & Tock")).toHaveTextContent("Delivered");
  // its return window is open, and still no clock runs
  expect(card("Tick & Tock").getByRole("button", { name: "Request a return" })).toBeInTheDocument();
  expect(vi.getTimerCount()).toBe(0);
});

// A render that isn't a tick (here: the buyer's name changes) lands after
// deliverAt but before the next tick: the clock stops, and must not stop on
// the stale time.
it("a stray re-render after deliverAt still reads Delivered", () => {
  vi.useFakeTimers();
  const start = Date.now();
  const seed = buildSeed(start);
  const base = seed.orders.find((o) => o.number === "A-10009")!; // Nour's, shipped
  const parcel: Order = {
    ...base,
    id: "order-fixture",
    number: "A-10020",
    shipments: [{ ...base.shipments[0], deliverAt: start + 1500 }],
  };
  const { store } = renderOrder("acc-nour", () => parcel, { extra: [parcel] });
  act(() => { vi.advanceTimersByTime(1000); });
  expect(card("Tick & Tock").getByText("On its way")).toBeInTheDocument();
  // past deliverAt, before the next tick
  vi.setSystemTime(start + 1600);
  act(() => { store.dispatch(renameBuyer({ buyerId: "acc-nour", name: "Nour A" })); });
  expect(card("Tick & Tock").getByText(/^Delivered /)).toBeInTheDocument();
  expect(currentStep("Tick & Tock")).toHaveTextContent("Delivered");
  expect(vi.getTimerCount()).toBe(0);
});

it("another buyer's order is a 404", () => {
  renderOrder("acc-nour", byNumber("A-10011"));
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  cleanup();
  renderOrder("acc-nour", () => "order-nope");
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

it("says the order was just placed", () => {
  const seed = buildSeed(Date.now());
  const base = seed.orders.find((o) => o.number === "A-10013")!; // Ahmed's
  const placed: Order = { ...base, id: "order-new", number: "A-10014" };
  renderOrder("acc-ahmed", () => placed, { extra: [placed], state: { placedNumber: "A-10014" } });
  expect(screen.getByText("Order A-10014 placed")).toBeInTheDocument();
});

it("no banner without the state", () => {
  renderOrder("acc-ahmed", byNumber("A-10013"));
  expect(screen.queryByText(/placed$/)).toBeNull();
});

it("a variant line shows its label under the name", () => {
  renderOrder("acc-omar", byNumber("A-10002"));
  const line = card("Carry Co.").getByText("Canvas tote").closest("li")!;
  expect(within(line).getByText("Standard / Natural")).toBeInTheDocument();
});

it("Buy again from a delivered shipment adds it and says so", async () => {
  const { store } = renderOrder("acc-ahmed", byNumber("A-10001"));
  const button = card("Tick & Tock").getByRole("button", { name: "Buy again from Tick & Tock" });
  const fee = card("Tick & Tock").getByText("Delivery: Free");
  expect(fee.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await userEvent.click(button);
  expect(store.getState().accounts.find(({ id }) => id === "acc-ahmed")).toMatchObject({
    cart: [{ itemId: "item-tt-field-watch-38-mm", quantity: 1 }],
  });
  expect(store.getState().notification.message).toBe("Added 1 item from A-10001 to your cart.");
});

it("each shipment of A-10004 buys again on its own", async () => {
  const { store } = renderOrder("acc-ahmed", byNumber("A-10004"));
  expect(card("Pocket Signal").getByRole("button", { name: "Buy again from Pocket Signal" })).toBeInTheDocument();
  await userEvent.click(card("Carry Co.").getByRole("button", { name: "Buy again from Carry Co." }));
  expect(store.getState().notification.message).toBe("Added 1 item from A-10004 to your cart.");
});

it("a placed order has no Buy again", () => {
  renderOrder("acc-ahmed", byNumber("A-10013"));
  expect(screen.queryByRole("button", { name: /Buy again/ })).not.toBeInTheDocument();
});

// -----------------
// Cancels and returns
// -----------------
const notification = (store: { getState: () => { notification: { message: string } } }) =>
  store.getState().notification.message;
// the page is hidden from screen readers until the dialog has gone
const dialogGone = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
const kidsStock = (store: { getState: () => { items: { id: string; stockNum: number }[] } }) =>
  store.getState().items.find(({ id }) => id === "item-tt-kids-digital-watch")!.stockNum;

it("cancel before shipping", async () => {
  const { store } = renderOrder("acc-ahmed", byNumber("A-10013"));
  expect(kidsStock(store)).toBe(30);
  await userEvent.click(card("Tick & Tock").getByRole("button", { name: "Cancel these items" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Cancel these items?" }));
  expect(
    dialog.getByText("Tick & Tock hasn't shipped them yet, so they're cancelled right away."),
  ).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Keep them" })).toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "Cancel items" }));
  await dialogGone();
  expect(card("Tick & Tock").getByText("Cancelled")).toBeInTheDocument();
  expect(card("Tick & Tock").getByText("You cancelled these items")).toBeInTheDocument();
  expect(card("Tick & Tock").queryByRole("button", { name: "Cancel these items" })).toBeNull();
  expect(notification(store)).toBe("Items from Tick & Tock cancelled.");
  expect(kidsStock(store)).toBe(32);
});

it("a stale cancel is refused", async () => {
  const { store, order } = renderOrder("acc-ahmed", byNumber("A-10013"));
  await userEvent.click(card("Tick & Tock").getByRole("button", { name: "Cancel these items" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Cancel these items?" }));
  const ref = { orderId: order!.id, shipmentId: order!.shipments[0].id };
  act(() => {
    store.dispatch(markPacked({ ...ref, at: Date.now() }));
    store.dispatch(markShipped({ ...ref, at: Date.now(), carrier: "Nile Express", trackingNo: "NE123456789" }));
  });
  await userEvent.click(dialog.getByRole("button", { name: "Cancel items" }));
  expect(notification(store)).toBe("Tick & Tock has already shipped these items.");
  expect(store.getState().notification.type).toBe("warning");
  expect(kidsStock(store)).toBe(30);
  await dialogGone();
  expect(card("Tick & Tock").getByText("On its way")).toBeInTheDocument();
});

it("return request", async () => {
  const { store, order } = renderOrder("acc-ahmed", byNumber("A-10007"));
  const closesAt = returnClosesAt(order!.shipments[0], Date.now())!;
  expect(card("Carry Co.").getByText(`Return by ${formatDay(closesAt)}`)).toBeInTheDocument();
  await userEvent.click(card("Carry Co.").getByRole("button", { name: "Request a return" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Request a return" }));
  expect(dialog.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent)).toEqual([
    "Changed my mind",
    "Arrived damaged",
    "Not as described",
    "Wrong item sent",
  ]);
  expect(dialog.getByRole("textbox", { name: "Anything to add? (optional)" })).toHaveAttribute("maxlength", "200");

  await userEvent.click(dialog.getByRole("button", { name: "Send request" }));
  expect(await dialog.findByText("Pick a reason")).toBeInTheDocument();
  // focus lands on the reasons, the first field in error
  await waitFor(() => expect(dialog.getAllByRole("radio")[0]).toHaveFocus());
  expect(store.getState().orders.find(({ id }) => id === order!.id)!.shipments[0].status).toBe("delivered");

  await userEvent.click(dialog.getByRole("radio", { name: "Arrived damaged" }));
  await userEvent.type(dialog.getByRole("textbox", { name: "Anything to add? (optional)" }), "Strap torn");
  await userEvent.click(dialog.getByRole("button", { name: "Send request" }));
  await dialogGone();
  expect(card("Carry Co.").getByText("Return requested")).toBeInTheDocument();
  expect(card("Carry Co.").getByText("Waiting for Carry Co. to approve it")).toBeInTheDocument();
  expect(card("Carry Co.").queryByRole("button", { name: "Request a return" })).toBeNull();
  expect(notification(store)).toBe("Return requested. Carry Co. will answer on this page.");
  expect(store.getState().orders.find(({ id }) => id === order!.id)!.shipments[0].returnRequest).toMatchObject({
    reason: "damaged",
    note: "Strap torn",
  });
});

it("window closed", () => {
  const { order } = renderOrder("acc-ahmed", byNumber("A-10001"));
  const closesAt = returnClosesAt(order!.shipments[0], Date.now())!;
  expect(card("Tick & Tock").queryByRole("button", { name: "Request a return" })).toBeNull();
  expect(card("Tick & Tock").getByText(`Returns closed ${formatDay(closesAt)}`)).toBeInTheDocument();
});
