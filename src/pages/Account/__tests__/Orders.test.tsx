import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import Orders from "../Orders";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { BuyerAccount } from "../../../features/types";

afterEach(cleanup);

const renderAs = (buyerId: string) => {
  const seed = buildSeed(Date.now());
  const ahmed = seed.accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;
  // a buyer who has never ordered
  const newBuyer: BuyerAccount = { ...ahmed, id: "acc-new", name: "Sara" };
  const rendered = renderWithStore(<Orders />, {
    route: ROUTES.accountOrders,
    preloadedState: {
      ...seed,
      accounts: [...seed.accounts, newBuyer],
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
