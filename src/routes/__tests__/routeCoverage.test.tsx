import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocationProbe } from "../../test/LocationProbe";
import RouterIndex from "../Index";
import { ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";
import { buildSeed } from "../../seed/buildSeed";

// Split from redirects.test.tsx: the account area, the seller placeholders
// and saving a product.
const app = <><RouterIndex /><LocationProbe /></>;
// a seed order's id, found by the number the buyer sees
const orderIdOf = (number: string) =>
  buildSeed(0).orders.find((order) => order.number === number)!.id;

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("route coverage", () => {
  it.each([
    [ROUTES.accountSaved, "Saved items", "Phase F"],
    [ROUTES.sellerProduct("unknown-item"), "Product details", "Phase E"],
    [ROUTES.sellerCustomers, "Customers", "Phase E"],
    [ROUTES.sellerCustomer("acc-ahmed"), "Customer details", "Phase E"],
    [ROUTES.sellerStore, "Your store", "Phase E"],
  ])("renders the placeholder at %s", async (route, title, phase) => {
    const seed = buildSeed(Date.now());
    renderWithStore(app, { route, preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed", sellerId: "acc-mona" } } });
    expect(await screen.findByRole("heading", { name: title, level: 2 })).toBeInTheDocument();
    expect(screen.getByText(`Arrives in ${phase}.`)).toBeInTheDocument();
  });

  it.each([
    [ROUTES.sellerOrders, "Orders"],
    [ROUTES.sellerOrder(orderIdOf("A-10013")), "Order A-10013"],
    [ROUTES.sellerOrder("order-1"), "Page not found"],
  ])("renders the seller page at %s", async (route, title) => {
    const seed = buildSeed(Date.now());
    renderWithStore(app, { route, preloadedState: { ...seed, session: { ...seed.session, sellerId: "acc-mona" } } });
    const heading = await screen.findByRole("heading", { name: title, level: 2 });
    expect(heading.closest(".sell")).not.toBeNull();
    expect(screen.queryByText(/^Arrives in Phase/)).toBeNull();
  });

  it.each([
    [ROUTES.account, "Hello, Ahmed", "Overview"],
    [ROUTES.accountOrders, "Your orders", "Orders"],
    [ROUTES.accountOrder(orderIdOf("A-10013")), "Order A-10013", "Orders"],
    [ROUTES.accountAddresses, "Your addresses", "Your addresses"],
    [ROUTES.accountPayments, "Payment methods", "Payment methods"],
    [ROUTES.accountProfile, "Your profile", "Profile"],
  ])("renders the account page at %s inside the account nav", async (route, title, current) => {
    const seed = buildSeed(Date.now());
    renderWithStore(app, { route, preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed" } } });
    const heading = await screen.findByRole("heading", { name: title, level: 2 });
    expect(heading.closest(".buy")).not.toBeNull();
    // the real page, not the placeholder with the same title
    expect(screen.queryByText(/^Arrives in Phase/)).toBeNull();
    const nav = within(screen.getByRole("navigation", { name: "Your account" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["Overview", "Orders", "Your addresses", "Payment methods", "Profile"],
    );
    expect(nav.getByRole("link", { name: current })).toHaveAttribute("aria-current", "page");
    expect(nav.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("the overview links each part of the account", async () => {
    const seed = buildSeed(Date.now());
    const orders = seed.orders.filter(({ buyerId }) => buyerId === "acc-ahmed").sort((a, b) => b.placedAt - a.placedAt);
    renderWithStore(app, { route: ROUTES.account, preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed" } } });
    await screen.findByRole("heading", { name: "Hello, Ahmed", level: 2 });
    expect(document.title).toBe("Your account · A-Store");
    const page = within(screen.getByRole("main"));
    const tile = (path: string) => page.getAllByRole("link").find((link) => link.getAttribute("href") === path && !link.closest("nav"))!;
    expect(tile(ROUTES.accountOrders)).toHaveTextContent(`${orders.length} orders, latest ${orders[0].number}`);
    expect(tile(ROUTES.accountAddresses)).toHaveTextContent("Home: 14 Nile Street, Cairo");
    expect(tile(ROUTES.accountPayments)).toHaveTextContent("Visa ending 4242");
    expect(tile(ROUTES.accountProfile)).toHaveTextContent("Profile");
  });

  it("guards the account area for a guest", async () => {
    renderWithStore(app, { route: ROUTES.accountAddresses });
    expect(await screen.findByRole("heading", { name: "Log in to see your account", level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Your account" })).toBeNull();
  });

  it("shows buyer links and the selected cart count on the home grid", async () => {
    const seed = buildSeed(Date.now());
    renderWithStore(app, {
      route: ROUTES.home,
      preloadedState: {
        ...seed,
        session: { ...seed.session, guestCart: [{ itemId: "item-hl-ceramic-mug", quantity: 2 }] },
      },
    });
    await screen.findAllByRole("button", { name: "Add to cart" });
    expect(screen.getByRole("link", { name: "A-Store home" })).toHaveAttribute("href", ROUTES.home);
    expect(screen.getByRole("link", { name: "Cart, 2 items" })).toHaveAttribute("href", ROUTES.cart);
    expect(screen.getByRole("link", { name: "Cart, 2 items" })).toHaveTextContent("2");
    expect(screen.getByRole("link", { name: "Your orders" })).toHaveAttribute("href", ROUTES.accountOrders);
  });

  it("saves a product and returns to the seller product grid", async () => {
    const user = userEvent.setup({ delay: null });
    const seed = buildSeed(Date.now());
    const { store } = renderWithStore(app, { route: ROUTES.sellerProductNew, preloadedState: { ...seed, session: { ...seed.session, sellerId: "acc-mona" } } });
    await screen.findByRole("heading", { name: "Add new item" });
    const nav = within(screen.getByRole("navigation", { name: "Seller centre" }));
    expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("href", ROUTES.seller);
    expect(nav.getByRole("link", { name: "Products" })).toHaveAttribute("href", ROUTES.sellerProducts);
    expect(nav.getByRole("link", { name: "Orders, 2 open" })).toHaveAttribute("href", ROUTES.sellerOrders);
    // pasted, not typed key by key: the form re-validates on every key
    const fill = async (field: HTMLElement, text: string) => {
      await user.click(field);
      await user.paste(text);
    };
    await fill(screen.getByRole("textbox", { name: "Name" }), "Route test product");
    await fill(screen.getByRole("textbox", { name: "Description" }), "A product for the route test.");
    await fill(screen.getByRole("textbox", { name: "Price" }), "12.50");
    await fill(screen.getByRole("spinbutton", { name: "Stock" }), "3");
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe(ROUTES.sellerProducts));
    expect(store.getState().items.find(({ name }) => name === "Route test product")).toMatchObject({ price: 12.5, stockNum: 3, storeId: "store-tick-tock", category: "watches" });
    expect(await screen.findByRole("heading", { name: "Route test product" })).toBeInTheDocument();
  });
});
