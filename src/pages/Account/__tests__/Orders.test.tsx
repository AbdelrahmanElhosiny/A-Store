import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, within } from "@testing-library/react";
import Orders from "../Orders";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { renameBuyer } from "../../../features/accountsSlice";
import { BuyerAccount, Order } from "../../../features/types";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Seed = ReturnType<typeof buildSeed>;
// extra: fixture orders made from the seed
const renderAs = (buyerId: string, extra: (seed: Seed) => Order[] = () => []) => {
  const seed = buildSeed(Date.now());
  const ahmed = seed.accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;
  // a buyer who has never ordered
  const newBuyer: BuyerAccount = { ...ahmed, id: "acc-new", name: "Sara" };
  const rendered = renderWithStore(<Orders />, {
    route: ROUTES.accountOrders,
    preloadedState: {
      ...seed,
      accounts: [...seed.accounts, newBuyer],
      orders: [...seed.orders, ...extra(seed)],
      session: { ...seed.session, buyerId },
    },
  });
  return { ...rendered, seed };
};

const rows = () =>
  within(screen.getByRole("list", { name: "Your orders" })).getAllByRole("link");

it("lists the buyer's orders, newest first, with total and status", () => {
  const { seed } = renderAs("acc-nour");
  expect(screen.getByRole("heading", { name: "Your orders", level: 2 })).toBeInTheDocument();
  expect(document.title).toBe("Your orders · A-Store");
  const expected = [
    ["A-10012", "$163", "Placed"],
    ["A-10009", "$189", "Shipped"],
    ["A-10006", "$83", "Delivered"],
    ["A-10003", "$59", "Delivered"],
  ];
  expect(rows()).toHaveLength(4);
  rows().forEach((row, index) => {
    const [number, total, status] = expected[index];
    const order = seed.orders.find((o) => o.number === number)!;
    expect(row).toHaveAttribute("href", ROUTES.accountOrder(order.id));
    expect(within(row).getByText(`Order ${number}`)).toBeInTheDocument();
    expect(within(row).getByText(total)).toBeInTheDocument();
    expect(within(row).getByText(status)).toBeInTheDocument();
  });
  // A-10012: a smart watch and a power bank
  expect(within(rows()[0]).getByText("2 items")).toBeInTheDocument();
  expect(within(rows()[0]).getByText(/^Placed \w{3} \d{1,2}, \d{4}$/)).toBeInTheDocument();
});

it("an order some stores are still packing reads Being packed", () => {
  renderAs("acc-omar");
  const a10011 = rows().find((row) => within(row).queryByText("Order A-10011"))!;
  expect(within(a10011).getByText("Being packed")).toBeInTheDocument();
});

it("a new buyer is pointed at the shop", () => {
  renderAs("acc-new");
  expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", ROUTES.home);
});

// Nour's A-10009 as a new order whose one parcel arrives in 1.5 s
const arriving = (seed: Seed): Order[] => {
  const base = seed.orders.find((o) => o.number === "A-10009")!;
  return [{
    ...base,
    id: "order-fixture",
    number: "A-10020",
    placedAt: Date.now(),
    shipments: [{ ...base.shipments[0], deliverAt: Date.now() + 1500 }],
  }];
};
const fixtureRow = () => rows().find((row) => within(row).queryByText("Order A-10020"))!;

it("the status turns Delivered when the parcel arrives, then the clock stops", () => {
  vi.useFakeTimers();
  renderAs("acc-nour", arriving);
  expect(within(fixtureRow()).getByText("Shipped")).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(2000); });
  expect(within(fixtureRow()).getByText("Delivered")).toBeInTheDocument();
  expect(vi.getTimerCount()).toBe(0);
});

it("a stray re-render after the parcel arrives still reads Delivered", () => {
  vi.useFakeTimers();
  const start = Date.now();
  const { store } = renderAs("acc-nour", arriving);
  act(() => { vi.advanceTimersByTime(1000); });
  expect(within(fixtureRow()).getByText("Shipped")).toBeInTheDocument();
  // past deliverAt, before the next tick
  vi.setSystemTime(start + 1600);
  act(() => { store.dispatch(renameBuyer({ buyerId: "acc-nour", name: "Nour A" })); });
  expect(within(fixtureRow()).getByText("Delivered")).toBeInTheDocument();
  expect(vi.getTimerCount()).toBe(0);
});

it("Buy again sits beside delivered and cancelled orders, outside the row's link", () => {
  renderAs("acc-nour");
  const buttons = screen.getAllByRole("button", { name: /^Buy again/ });
  expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Buy again: order A-10006",
    "Buy again: order A-10003",
  ]);
  buttons.forEach((button) => {
    const li = button.closest("li")!;
    const link = within(li).getByRole("link");
    expect(link.contains(button)).toBe(false);
  });
});
