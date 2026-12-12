import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import { ROUTES } from "../../../../constant/routes";
import { sellerProductsLink } from "../../../../features/products";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { sellerState } from "../../../../test/sellerState";

const app = <><RouterIndex /><LocationProbe /></>;

// Fake timers (the Checkout tests' set): the page's clock and the route
// focus frames run without real waits.
beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const renderOrders = async (search = "", sellerId = "acc-mona") => {
  const rendered = renderWithStore(app, {
    preloadedState: sellerState(sellerId, Date.now()),
    route: ROUTES.sellerOrders + search,
  });
  await screen.findByRole("heading", { name: "Orders", level: 2 });
  return rendered;
};
// the table's rows without its header row
const bodyRows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const rowNumbers = () => bodyRows().map((row) => within(row).getByRole("link").textContent);
const location = () => screen.getByTestId("location").textContent;

it("opens on To pack, with the late orders and a count per tab", async () => {
  await renderOrders();
  await waitFor(() => expect(document.title).toBe("Orders · A-Store"));
  expect(screen.getByRole("tab", { name: /To pack/ })).toHaveAttribute("aria-selected", "true");
  expect(rowNumbers()).toEqual(["A-10013", "A-10012"]);
  bodyRows().forEach((row) => expect(within(row).getByText("Late")).toBeInTheDocument());

  const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
  [/To pack\s*2/, /To ship\s*0/, /Shipped\s*1/, /Delivered\s*3/, /Returns\s*0/, /Cancelled\s*0/, /All\s*6/].forEach(
    (pattern, index) => expect(tabs[index]).toMatch(pattern),
  );
  // the columns
  const header = within(screen.getByRole("table")).getAllByRole("columnheader").map((cell) => cell.textContent);
  expect(header).toEqual(["Order", "Buyer", "Placed", "Items", "Total", "Status"]);
  expect(within(bodyRows()[1]).getByText("Nour")).toBeInTheDocument();
  expect(within(bodyRows()[1]).getByText("$129")).toBeInTheDocument();
});

it("a tab writes ?tab=", async () => {
  await renderOrders();
  const user = setupUser();
  await user.click(screen.getByRole("tab", { name: /Delivered/ }));
  expect(location()).toBe(`${ROUTES.sellerOrders}?tab=delivered`);
  expect(rowNumbers()).toEqual(["A-10008", "A-10005", "A-10001"]);
  bodyRows().forEach((row) => expect(within(row).queryByText("Late")).toBeNull());
});

it("a search lands on All, and a row opens its order", async () => {
  await renderOrders("?q=nour");
  expect(screen.getByRole("tab", { name: /All/ })).toHaveAttribute("aria-selected", "true");
  expect(rowNumbers()).toEqual(["A-10012", "A-10009"]);
  expect(screen.getByRole("searchbox", { name: "Search orders" })).toHaveValue("nour");

  const user = setupUser();
  await user.click(screen.getByRole("link", { name: "A-10012" }));
  expect(await screen.findByRole("heading", { name: "Order A-10012", level: 2 })).toBeInTheDocument();
  expect(location()).toBe(ROUTES.sellerOrder("order-A-10012"));
});

it("the search field writes ?q= in place, and finds orders in every tab", async () => {
  await renderOrders();
  const user = setupUser();
  // the page opened on To pack without asking: a search lands on All
  await user.type(screen.getByRole("searchbox", { name: "Search orders" }), "10001");
  expect(location()).toBe(`${ROUTES.sellerOrders}?q=10001`);
  expect(screen.getByRole("tab", { name: /All/ })).toHaveAttribute("aria-selected", "true");
  expect(rowNumbers()).toEqual(["A-10001"]);
  // cleared, it's back on To pack
  await user.clear(screen.getByRole("searchbox", { name: "Search orders" }));
  expect(location()).toBe(ROUTES.sellerOrders);
  expect(screen.getByRole("tab", { name: /To pack/ })).toHaveAttribute("aria-selected", "true");
});

it("a search keeps a tab the address asked for", async () => {
  await renderOrders("?tab=shipped");
  const user = setupUser();
  await user.type(screen.getByRole("searchbox", { name: "Search orders" }), "A-100");
  expect(location()).toBe(`${ROUTES.sellerOrders}?tab=shipped&q=A-100`);
  expect(screen.getByRole("tab", { name: /Shipped/ })).toHaveAttribute("aria-selected", "true");
  expect(bodyRows()).toHaveLength(1);
});

it("a clicked To pack tab stays through a search", async () => {
  await renderOrders("?tab=all");
  const user = setupUser();
  // the tab a search would not pick is written out, so the search keeps it
  await user.click(screen.getByRole("tab", { name: /To pack/ }));
  expect(location()).toBe(`${ROUTES.sellerOrders}?tab=to-pack`);
  await user.type(screen.getByRole("searchbox", { name: "Search orders" }), "A-100");
  expect(location()).toBe(`${ROUTES.sellerOrders}?tab=to-pack&q=A-100`);
  expect(screen.getByRole("tab", { name: /To pack/ })).toHaveAttribute("aria-selected", "true");
});

it("the page's search and the header's are named apart", async () => {
  await renderOrders();
  expect(screen.getByRole("search", { name: "Search orders" })).toContainElement(
    screen.getByRole("searchbox", { name: "Search orders" }),
  );
  expect(screen.getByRole("search", { name: "Search orders and products" })).toBeInTheDocument();
});

it("search also points at products", async () => {
  await renderOrders("?q=watch");
  const link = screen.getByRole("link", { name: "7 products match “watch”" });
  expect(link).toHaveAttribute("href", sellerProductsLink({ q: "watch" }));
  // no order matches "watch"
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByText("No orders match")).toBeInTheDocument();
  cleanup();

  await renderOrders("?q=nour");
  expect(screen.queryByText(/products? match/)).toBeNull();
});

it("late only, with a chip to take it off", async () => {
  await renderOrders("?tab=all&late=1");
  expect(bodyRows()).toHaveLength(2);
  expect(screen.getByText("Late only")).toBeInTheDocument();

  const user = setupUser();
  await user.click(screen.getByRole("button", { name: "Remove Late only" }));
  expect(location()).toBe(`${ROUTES.sellerOrders}?tab=all`);
  expect(bodyRows()).toHaveLength(6);
  expect(screen.queryByText("Late only")).toBeNull();
  // the chip went with its button: focus moves to the tab that's open
  await waitFor(() => expect(screen.getByRole("tab", { name: /All/ })).toHaveFocus());
});

it("each seller sees only their store's orders", async () => {
  await renderOrders("?tab=all", "acc-laila");
  expect(rowNumbers()).toEqual(["A-10011", "A-10010", "A-10006", "A-10002"]);
});

it("?tab=returns lists the return requests", async () => {
  const state = sellerState("acc-karim", Date.now());
  const orders = state.orders!.map((order) =>
    order.number !== "A-10007"
      ? order
      : { ...order, shipments: order.shipments.map((s) => ({ ...s, status: "return-requested" as const })) },
  );
  renderWithStore(app, {
    preloadedState: { ...state, orders },
    route: `${ROUTES.sellerOrders}?tab=returns`,
  });
  await screen.findByRole("heading", { name: "Orders", level: 2 });
  expect(screen.getByRole("tab", { name: /Returns/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: /Returns/ }).textContent).toMatch(/Returns\s*1/);
  expect(rowNumbers()).toEqual(["A-10007"]);
  expect(within(bodyRows()[0]).getByText("Return requested")).toBeInTheDocument();
});
