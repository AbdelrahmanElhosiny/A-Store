import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NavigateFunction, useNavigate } from "react-router-dom";
import RouterIndex from "../../../../routes/Index";
import type { RootState } from "../../../../app/store";
import { ROUTES } from "../../../../constant/routes";
import { addOrder } from "../../../../features/ordersSlice";
import { sellerProductsLink } from "../../../../features/products";
import { sellerOrdersLink } from "../../../../features/sellerOrders";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { liveOrder, sellerState } from "../../../../test/sellerState";

const app = <><RouterIndex /><LocationProbe /></>;
const TT = "store-tick-tock";

// Fake timers (the orders tests' set), at a fixed local time: 15:30, so
// "Today" holds the two orders of 2 and 6 hours ago.
beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.setSystemTime(new Date(2026, 10, 13, 15, 30));
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const renderDashboard = async (
  search = "",
  state: Partial<RootState> = sellerState("acc-mona", Date.now()),
  storeName = "Tick & Tock",
) => {
  const rendered = renderWithStore(app, { preloadedState: state, route: ROUTES.seller + search });
  await screen.findByRole("heading", { name: storeName, level: 2 });
  return rendered;
};
const region = (name: string) => within(screen.getByRole("region", { name }));
const location = () => screen.getByTestId("location").textContent;
// the figure tiles, label to value
const figures = () =>
  Object.fromEntries(
    region("Sales").getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );
const topNames = () =>
  region("Top products").getAllByRole("listitem").map((item) => item.querySelector(".name")?.textContent);

it("the to-do links each count to its filtered list", async () => {
  await renderDashboard();
  await waitFor(() => expect(document.title).toBe("Dashboard · A-Store"));
  const todo = region("To do");
  const link = (name: string) => todo.getByRole("link", { name });
  expect(link("To pack 2")).toHaveAttribute("href", sellerOrdersLink({ tab: "to-pack" }));
  expect(link("To ship 0")).toHaveAttribute("href", sellerOrdersLink({ tab: "to-ship" }));
  expect(link("Late 2")).toHaveAttribute("href", sellerOrdersLink({ tab: "all", late: true }));
  expect(link("Low on stock 2")).toHaveAttribute("href", sellerProductsLink({ status: "active", stock: "low" }));
  expect(link("Sold out 1")).toHaveAttribute("href", sellerProductsLink({ status: "active", stock: "out" }));
  expect(link("Return requests 0")).toHaveAttribute("href", sellerOrdersLink({ tab: "returns" }));
  expect(link("Return requests 0")).toHaveClass("zero");
  // zero is muted, and Late is red while anything is late
  expect(link("To ship 0")).toHaveClass("zero");
  expect(link("To pack 2")).not.toHaveClass("zero");
  expect(link("Late 2")).toHaveClass("alert");
});

it("figures by period: 7 days by default, the address keeps the choice", async () => {
  const user = setupUser();
  await renderDashboard();
  const buttons = region("Sales").getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual(["Today", "7 days", "30 days", "All time"]);
  expect(region("Sales").getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "true");
  expect(figures()).toEqual({ Revenue: "$404", Orders: "4", "Units sold": "6", "Average order": "$101" });

  await user.click(region("Sales").getByRole("button", { name: "All time" }));
  expect(location()).toBe(`${ROUTES.seller}?period=all`);
  expect(region("Sales").getByRole("button", { name: "All time" })).toHaveAttribute("aria-pressed", "true");
  expect(region("Sales").getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "false");
  expect(figures()).toEqual({ Revenue: "$558", Orders: "6", "Units sold": "8", "Average order": "$93" });
  expect(topNames()[0]).toBe("Kids' digital watch");

  await user.click(region("Sales").getByRole("button", { name: "Today" }));
  expect(location()).toBe(`${ROUTES.seller}?period=today`);
  expect(figures()).toEqual({ Revenue: "$177", Orders: "2", "Units sold": "3", "Average order": "$88.50" });
  expect(topNames()).toEqual(["Kids' digital watch", "Smart watch"]);

  // back to the default leaves the address plain
  await user.click(region("Sales").getByRole("button", { name: "7 days" }));
  expect(location()).toBe(ROUTES.seller);
});

it("a period replaces the address: Back leaves the dashboard", async () => {
  const user = setupUser();
  let navigate: NavigateFunction = () => undefined;
  const NavigateProbe = () => {
    navigate = useNavigate();
    return null;
  };
  renderWithStore(<>{app}<NavigateProbe /></>, {
    preloadedState: sellerState("acc-mona", Date.now()),
    routerEntries: [ROUTES.sellerOrders, ROUTES.seller],
  });
  await screen.findByRole("heading", { name: "Tick & Tock", level: 2 });
  await user.click(region("Sales").getByRole("button", { name: "All time" }));
  await user.click(region("Sales").getByRole("button", { name: "Today" }));
  expect(location()).toBe(`${ROUTES.seller}?period=today`);
  act(() => navigate(-1));
  expect(location()).toBe(ROUTES.sellerOrders);
});

it("an unknown period reads as 7 days", async () => {
  await renderDashboard("?period=year");
  expect(region("Sales").getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "true");
  expect(figures().Revenue).toBe("$404");
});

it("recent orders: the five newest, each linking to its order", async () => {
  const state = sellerState("acc-mona", Date.now());
  await renderDashboard("", state);
  const rows = region("Recent orders").getAllByRole("listitem");
  expect(rows).toHaveLength(5);
  const numbers = ["A-10013", "A-10012", "A-10009", "A-10008", "A-10005"];
  rows.forEach((row, index) => {
    const order = state.orders!.find(({ number }) => number === numbers[index])!;
    expect(within(row).getByRole("link", { name: numbers[index] })).toHaveAttribute("href", ROUTES.sellerOrder(order.id));
  });
  expect(within(rows[0]).getByText("$48")).toBeInTheDocument();
  expect(within(rows[0]).getByText("Late")).toBeInTheDocument();
  expect(region("Recent orders").getByRole("link", { name: "All orders" })).toHaveAttribute(
    "href",
    sellerOrdersLink({ tab: "all" }),
  );
});

it("a new order raises To pack, and Late follows a minute later", async () => {
  const { store } = await renderDashboard();
  act(() => {
    store.dispatch(addOrder(liveOrder(Date.now())));
  });
  const todo = region("To do");
  expect(todo.getByRole("link", { name: "To pack 3" })).toBeInTheDocument();
  expect(todo.getByRole("link", { name: "Late 2" })).toBeInTheDocument();
  await act(async () => {
    vi.advanceTimersByTime(61_000);
  });
  expect(todo.getByRole("link", { name: "Late 3" })).toBeInTheDocument();
  expect(region("Recent orders").getAllByRole("listitem")[0]).toHaveTextContent("A-10014");
});

it("a store with no products and no orders points to Add product", async () => {
  const seed = sellerState("acc-mona", Date.now());
  const state: Partial<RootState> = {
    ...seed,
    items: seed.items!.filter(({ storeId }) => storeId !== TT),
    orders: seed
      .orders!.map((order) => ({ ...order, shipments: order.shipments.filter(({ storeId }) => storeId !== TT) }))
      .filter(({ shipments }) => shipments.length > 0),
  };
  await renderDashboard("", state);
  expect(screen.getByRole("heading", { name: "Your store is ready", level: 3 })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Add product" })).toHaveAttribute("href", ROUTES.sellerProductNew);
  expect(screen.queryByRole("region", { name: "To do" })).toBeNull();
});

// the chart's figure: its table's rows, and the Revenue column summed
const chart = () => within(screen.getByRole("figure"));
const chartRevenue = () => {
  const rows = chart().getAllByRole("row").slice(1);
  const sum = rows.reduce(
    (total, row) => total + Number(within(row).getAllByRole("cell")[0].textContent!.replace(/[^0-9.]/g, "")),
    0,
  );
  return { rows: rows.length, sum };
};

it("the chart follows the period", async () => {
  await renderDashboard();
  const figure = screen.getByRole("figure");
  expect(chart().getByText("Revenue per day, last 7 days")).toBeInTheDocument();
  expect(chart().getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Day", "Revenue", "Orders"]);
  expect(chartRevenue()).toEqual({ rows: 8, sum: 404 });
  const svg = figure.querySelector("svg")!;
  expect(svg).toHaveAttribute("aria-hidden", "true");
  const bars = svg.querySelectorAll("rect[data-day]");
  expect(bars).toHaveLength(8);
  bars.forEach((bar) => expect(bar).not.toHaveAttribute("rx"));
});

it("today shows a note instead of the chart", async () => {
  await renderDashboard("?period=today");
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("Sales by day show for 7 days, 30 days and All time.")).toBeInTheDocument();
});

it("all time charts from the first order", async () => {
  await renderDashboard("?period=all");
  expect(chart().getByText("Revenue per day, all time")).toBeInTheDocument();
  expect(chartRevenue().sum).toBe(558);
});
