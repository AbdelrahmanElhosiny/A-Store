import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import { ROUTES } from "../../../../constant/routes";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { sellerState } from "../../../../test/sellerState";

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

const renderCustomers = async (search = "", sellerId = "acc-mona") => {
  const rendered = renderWithStore(app, {
    preloadedState: sellerState(sellerId, Date.now()),
    route: ROUTES.sellerCustomers + search,
  });
  await screen.findByRole("heading", { name: "Customers", level: 2 });
  return { ...rendered, user: setupUser() };
};
const location = () => screen.getByTestId("location").textContent;
// the body rows' names, top to bottom
const names = () =>
  within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

it("lists the store's customers by spend", async () => {
  await renderCustomers();
  await waitFor(() => expect(document.title).toBe("Customers · A-Store"));
  expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
    "Name", "City", "Orders", "Units", "Total spent", "Last order",
  ]);
  expect(names()).toEqual(["Nour", "Ahmed", "Omar"]);
  const nour = within(screen.getAllByRole("row")[1]);
  expect(nour.getByText("Giza")).toBeInTheDocument();
  expect(nour.getByText("$318")).toBeInTheDocument();
});

it("sorts by last order in the address", async () => {
  const { user } = await renderCustomers();
  const sort = screen.getByRole("combobox", { name: /^Sort by/ });
  expect(sort).toHaveTextContent("Total spent");
  await user.click(sort);
  await user.click(await screen.findByRole("option", { name: "Last order" }));
  expect(location()).toBe(`${ROUTES.sellerCustomers}?sort=recent`);
  expect(names()).toEqual(["Ahmed", "Nour", "Omar"]);
  expect(screen.getByRole("combobox", { name: /^Sort by/ })).toHaveTextContent("Last order");

  // back to the default leaves the address plain
  await user.click(screen.getByRole("combobox", { name: /^Sort by/ }));
  await user.click(await screen.findByRole("option", { name: "Total spent" }));
  expect(location()).toBe(ROUTES.sellerCustomers);
  expect(names()).toEqual(["Nour", "Ahmed", "Omar"]);
});

it("opens sorted by the address, and an unknown sort is by spend", async () => {
  await renderCustomers("?sort=recent");
  expect(names()).toEqual(["Ahmed", "Nour", "Omar"]);
  cleanup();
  await renderCustomers("?sort=name");
  expect(names()).toEqual(["Nour", "Ahmed", "Omar"]);
});

it("names link to the customer's profile", async () => {
  await renderCustomers();
  expect(screen.getByRole("link", { name: "Ahmed" })).toHaveAttribute("href", ROUTES.sellerCustomer("acc-ahmed"));
  expect(screen.getByRole("link", { name: "Nour" })).toHaveAttribute("href", ROUTES.sellerCustomer("acc-nour"));
  expect(screen.getByRole("link", { name: "Omar" })).toHaveAttribute("href", ROUTES.sellerCustomer("acc-omar"));
});

it("a store with no orders yet says so", async () => {
  const state = sellerState("acc-mona", Date.now());
  renderWithStore(app, { preloadedState: { ...state, orders: [] }, route: ROUTES.sellerCustomers });
  await screen.findByRole("heading", { name: "Customers", level: 2 });
  expect(screen.getByText("No customers yet")).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
});
