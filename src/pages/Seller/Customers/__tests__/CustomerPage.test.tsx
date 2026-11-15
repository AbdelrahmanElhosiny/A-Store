import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import { ROUTES } from "../../../../constant/routes";
import { buildSeed } from "../../../../seed/buildSeed";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { liveOrder, sellerState } from "../../../../test/sellerState";

const app = <><RouterIndex /><LocationProbe /></>;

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

const orderIdOf = (number: string) => buildSeed(0).orders.find((o) => o.number === number)!.id;
const renderAt = async (sellerId: string, route: string, heading: string) => {
  const rendered = renderWithStore(app, { preloadedState: sellerState(sellerId, Date.now()), route });
  await screen.findByRole("heading", { name: heading, level: 2 });
  return { ...rendered, user: setupUser() };
};
const location = () => screen.getByTestId("location").textContent;
const region = (name: string) => within(screen.getByRole("region", { name }));

it("a buyer with no orders here is a 404", async () => {
  await renderAt("acc-karim", ROUTES.sellerCustomer("acc-nour"), "Page not found");
  expect(screen.queryByText("Nour")).toBeNull();
  expect(screen.queryByText("30 Talaat Harb Street")).toBeNull();
});

it("an unknown buyer is a 404", async () => {
  await renderAt("acc-mona", ROUTES.sellerCustomer("acc-nobody"), "Page not found");
});

it("shows what came with this store's orders", async () => {
  await renderAt("acc-mona", ROUTES.sellerCustomer("acc-ahmed"), "Ahmed");
  await waitFor(() => expect(document.title).toBe("Ahmed · A-Store"));

  const contact = region("Contact");
  expect(contact.getByText("From their latest order")).toBeInTheDocument();
  expect(contact.getByText("14 Nile Street")).toBeInTheDocument();
  expect(contact.getByText("+20 100 000 0001")).toBeInTheDocument();

  expect(screen.getByText("First order")).toBeInTheDocument();
  expect(screen.getByText("Last order")).toBeInTheDocument();
  expect(screen.getByText("$143")).toBeInTheDocument();

  const orders = region("Orders");
  const rows = orders.getAllByRole("row").slice(1);
  expect(rows.map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual(["A-10013", "A-10001"]);
  expect(within(rows[0]).getByText("To pack")).toBeInTheDocument();
  // waiting over a minute: Late, as on the orders page
  expect(within(rows[0]).getByText("Late")).toBeInTheDocument();
  expect(within(rows[1]).queryByText("Late")).toBeNull();
  expect(within(rows[1]).getByText("Delivered")).toBeInTheDocument();
  expect(orders.getByRole("link", { name: "A-10013" })).toHaveAttribute("href", ROUTES.sellerOrder(orderIdOf("A-10013")));
  expect(orders.getByRole("link", { name: "A-10001" })).toHaveAttribute("href", ROUTES.sellerOrder(orderIdOf("A-10001")));

  expect(region("Buys most").getAllByRole("listitem")[0]).toHaveTextContent("Kids' digital watch");

  // nothing from his account or his other stores' orders
  expect(screen.queryByText(/Smart Village/)).toBeNull();
  expect(screen.queryByText(/Visa ending/)).toBeNull();
  expect(screen.queryByText(/Clear phone case/)).toBeNull();
});

it("an order lists only this store's items", async () => {
  await renderAt("acc-mona", ROUTES.sellerCustomer("acc-nour"), "Nour");
  const row = region("Orders").getByRole("link", { name: "A-10012" }).closest("tr")!;
  expect(within(row).getByText(/Smart watch/)).toBeInTheDocument();
  expect(screen.queryByText(/Power bank/)).toBeNull();
});

it("the order page's buyer link opens the profile", async () => {
  const { user } = await renderAt("acc-mona", ROUTES.sellerOrder(orderIdOf("A-10013")), "Order A-10013");
  await user.click(screen.getByRole("link", { name: "Ahmed" }));
  expect(await screen.findByRole("heading", { name: "Ahmed", level: 2 })).toBeInTheDocument();
  expect(location()).toBe(ROUTES.sellerCustomer("acc-ahmed"));
});

it("goes back to all customers", async () => {
  const { user } = await renderAt("acc-mona", ROUTES.sellerCustomer("acc-omar"), "Omar");
  await user.click(screen.getByRole("link", { name: "All customers" }));
  expect(await screen.findByRole("heading", { name: "Customers", level: 2 })).toBeInTheDocument();
});

it("says where an order went only when the address differs", async () => {
  const now = Date.now();
  const state = sellerState("acc-mona", now);
  // the newest order: the same address, with a new name and phone on it
  const sameAddress = liveOrder(now, [{}], { id: "order-same", number: "A-10014" });
  sameAddress.shipTo = { ...sameAddress.shipTo, name: "Ahmed Hassan", phoneNum: "+20 100 999 9999" };
  // an older one sent elsewhere
  const elsewhere = liveOrder(now - 1000, [{}], { id: "order-elsewhere", number: "A-10015" });
  elsewhere.shipTo = { ...elsewhere.shipTo, line1: "9 Pyramids Road", city: "Giza", zipCode: "12511" };
  renderWithStore(app, {
    preloadedState: { ...state, orders: [...state.orders!, sameAddress, elsewhere] },
    route: ROUTES.sellerCustomer("acc-ahmed"),
  });
  await screen.findByRole("heading", { name: "Ahmed Hassan", level: 2 });
  const orders = region("Orders");
  const rows = orders.getAllByRole("row").slice(1);
  expect(rows.map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual([
    "A-10014",
    "A-10015",
    "A-10013",
    "A-10001",
  ]);
  expect(within(rows[1]).getByText("To 9 Pyramids Road, Giza")).toBeInTheDocument();
  // the seed orders went to the same address under the old name and phone
  expect(orders.getAllByText(/^To \d/)).toHaveLength(1);
});
