import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Cart from "../Cart";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { CartLine, Item } from "../../../features/types";

afterEach(cleanup);

const WATCH = "item-tt-smart-watch"; // 2 in stock
const BACKPACK = "item-cc-city-backpack";
const CHRONOGRAPH = "item-tt-chronograph-leather-strap"; // sold out

const renderCart = (guestCart: CartLine[], changeItems = (items: Item[]) => items) => {
  const seed = buildSeed(Date.now());
  return renderWithStore(<Cart />, {
    route: ROUTES.cart,
    preloadedState: {
      ...seed,
      items: changeItems(seed.items),
      session: { ...seed.session, guestCart },
    },
  });
};

it("sends the buyer to checkout instead of placing the order", () => {
  renderCart([{ itemId: WATCH, quantity: 1 }]);
  const checkout = screen.getByRole("link", { name: "Checkout" });
  expect(checkout).toHaveAttribute("href", ROUTES.checkout);
  expect(checkout).not.toHaveAttribute("aria-disabled");
  expect(screen.queryByRole("button", { name: "Place order" })).toBeNull();
});

it("says why a line won't be ordered", () => {
  renderCart(
    [
      { itemId: WATCH, quantity: 3 },
      { itemId: BACKPACK, quantity: 1 },
      { itemId: CHRONOGRAPH, quantity: 1 },
    ],
    (items) => items.map((item) => (item.id === BACKPACK ? { ...item, status: "archived" } : item)),
  );
  expect(screen.getByText("Only 2 in stock: 2 will be ordered")).toBeInTheDocument();
  expect(screen.getByText("No longer available: won't be ordered")).toBeInTheDocument();
  expect(screen.getByText("Sold out: won't be ordered")).toBeInTheDocument();
});

it("can't check out when nothing can be ordered", () => {
  renderCart([{ itemId: CHRONOGRAPH, quantity: 1 }]);
  expect(screen.getByRole("link", { name: "Checkout" })).toHaveAttribute("aria-disabled", "true");
});

it("each name links to its product page", () => {
  renderCart([{ itemId: WATCH, quantity: 1 }, { itemId: CHRONOGRAPH, quantity: 1 }]);
  expect(screen.getByRole("link", { name: "Smart watch" })).toHaveAttribute("href", ROUTES.product(WATCH));
  expect(screen.getByRole("link", { name: "Chronograph, leather strap" })).toHaveAttribute("href", ROUTES.product(CHRONOGRAPH));
});

// its product page is a 404 for archived and draft items
it("a line no longer for sale names the item without a link", () => {
  renderCart(
    [{ itemId: WATCH, quantity: 1 }, { itemId: BACKPACK, quantity: 1 }],
    (items) => items.map((item) => (item.id === BACKPACK ? { ...item, status: "archived" } : item)),
  );
  expect(screen.getByRole("heading", { name: "City backpack", level: 3 })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "City backpack" })).toBeNull();
  expect(screen.getByRole("link", { name: "Smart watch" })).toHaveAttribute("href", ROUTES.product(WATCH));
});

it("a line no longer for sale can only go down", () => {
  const { store } = renderCart(
    [{ itemId: BACKPACK, quantity: 2 }],
    (items) => items.map((item) => (item.id === BACKPACK ? { ...item, status: "archived" } : item)),
  );
  const line = within(screen.getByRole("group", { name: "City backpack in cart" }));
  expect(line.getByRole("button", { name: "One more" })).toBeDisabled();
  expect(line.getByRole("button", { name: "One less" })).toBeEnabled();
  expect(store.getState().session.guestCart).toEqual([{ itemId: BACKPACK, quantity: 2 }]);
});

// -------- variants --------
const TOTE = "item-cc-canvas-tote";
const renderAhmedCart = (cart: CartLine[]) => {
  const seed = buildSeed(Date.now());
  return renderWithStore(<Cart />, {
    route: ROUTES.cart,
    preloadedState: {
      ...seed,
      accounts: seed.accounts.map((account) =>
        account.id === "acc-ahmed" && account.role === "buyer" ? { ...account, cart } : account,
      ),
      session: { ...seed.session, buyerId: "acc-ahmed" },
    },
  });
};
const lineOf = (label: string) =>
  screen.getByRole("group", { name: `Canvas tote, ${label} in cart` }).closest("li")!;

it("variant lines show their label and price", () => {
  renderAhmedCart([
    { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
    { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
  ]);
  expect(screen.getAllByRole("link", { name: "Canvas tote" })).toHaveLength(2);
  const large = within(lineOf("Large / Black"));
  expect(large.getByText("Large / Black")).toBeInTheDocument();
  expect(large.getByText("$35 each")).toBeInTheDocument();
  const standard = within(lineOf("Standard / Natural"));
  expect(standard.getByText("Standard / Natural")).toBeInTheDocument();
  expect(standard.getByText("$29 each")).toBeInTheDocument();
  // the subtotal uses each variant's own price
  expect(screen.getByText("$64")).toBeInTheDocument();
});

it("a line whose variant is gone shows no price", () => {
  renderAhmedCart([{ itemId: TOTE, variantId: `${TOTE}-gone`, quantity: 1 }]);
  expect(screen.getByText("No longer available: won't be ordered")).toBeInTheDocument();
  expect(screen.queryByText(/each$/)).toBeNull();
});

it("one variant's stepper doesn't touch the other", async () => {
  const user = userEvent.setup();
  const { store } = renderAhmedCart([
    { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
    { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
  ]);
  await user.click(within(lineOf("Standard / Natural")).getByRole("button", { name: "One more" }));
  const ahmed = store.getState().accounts.find(({ id }) => id === "acc-ahmed");
  expect(ahmed?.role === "buyer" && ahmed.cart).toEqual([
    { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
    { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 2 },
  ]);
});

it("a line whose variant is gone shows as no longer available, and can be removed", async () => {
  const user = userEvent.setup();
  const { store } = renderAhmedCart([{ itemId: TOTE, variantId: `${TOTE}-v9`, quantity: 1 }]);
  expect(screen.getByText("No longer available: won't be ordered")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Checkout" })).toHaveAttribute("aria-disabled", "true");
  await user.click(screen.getByRole("button", { name: "Remove Canvas tote from cart" }));
  const ahmed = store.getState().accounts.find(({ id }) => id === "acc-ahmed");
  expect(ahmed?.role === "buyer" && ahmed.cart).toEqual([]);
});
