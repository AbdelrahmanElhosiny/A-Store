import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import Product from "../Product";
import { ADDED_MS } from "../../../components/CartControl";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { selectCartCount } from "../../../features/selectors";
import { ItemStatus } from "../../../features/types";
import { renderWithStore } from "../../../test/renderWithStore";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderAt = (route: string, preloadedState?: ReturnType<typeof buildSeed>) =>
  renderWithStore(
    <Routes>
      <Route path={`/${ROUTE_PATTERNS.product}`} element={<Product />} />
    </Routes>,
    { route, preloadedState },
  );
// the product itself, apart from the "More from" cards
const main = (name = "Smart watch") => screen.getByRole("region", { name });

it("shows the product and who sells it", () => {
  const { container } = renderAt(ROUTES.product("item-tt-smart-watch"));
  expect(screen.getByRole("heading", { name: "Smart watch", level: 2 })).toBeInTheDocument();
  expect(within(main()).getByText("$129")).toBeInTheDocument();
  expect(within(main()).getByText("Only 2 left")).toBeInTheDocument();
  expect(screen.getByText("Heart rate, sleep tracking and a week of battery life.")).toBeInTheDocument();
  expect(within(main()).getByText(/^Sold by/)).toHaveTextContent("Sold by Tick & Tock");
  expect(within(main()).getByRole("link", { name: "Tick & Tock" })).toHaveAttribute("href", ROUTES.store("tick-tock"));
  const picture = container.querySelector(".picture img");
  expect(picture).toHaveAttribute("loading", "eager");
  expect(picture).toHaveAttribute("fetchpriority", "high");
  expect(document.title).toBe("Smart watch · A-Store");
});

it("adds to the cart up to the stock", async () => {
  // fake timers: "Added" shows for ADDED_MS without a real wait
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const { store } = renderAt(ROUTES.product("item-tt-smart-watch"));
  await user.click(within(main()).getByRole("button", { name: "Add to cart" }));
  expect(selectCartCount(store.getState())).toBe(1);
  // "Added" shows for a moment before the stepper
  expect(within(main()).queryByRole("button", { name: "One more" })).toBeNull();
  act(() => { vi.advanceTimersByTime(ADDED_MS); });
  const more = within(main()).getByRole("button", { name: "One more" });
  await user.click(more);
  expect(selectCartCount(store.getState())).toBe(2);
  expect(within(main()).getByRole("button", { name: "One more" })).toBeDisabled();
});

it("more from the store: 4 best-selling cards, not this one", () => {
  renderAt(ROUTES.product("item-tt-smart-watch"));
  const more = screen.getByRole("region", { name: "More from Tick & Tock" });
  const cards = within(more).getAllByRole("article");
  expect(cards).toHaveLength(4);
  expect(within(more).queryByRole("heading", { name: "Smart watch" })).toBeNull();
  cards.forEach((card) =>
    expect(within(card).getByRole("link").getAttribute("href")).toMatch(/^\/p\/item-tt-/),
  );
});

it("draft and missing items are a 404", () => {
  (["draft", "archived"] as ItemStatus[]).forEach((status) => {
    const seed = buildSeed(Date.now());
    seed.items = seed.items.map((item) =>
      item.id === "item-tt-smart-watch" ? { ...item, status } : item,
    );
    renderAt(ROUTES.product("item-tt-smart-watch"), seed);
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Smart watch" })).toBeNull();
    cleanup();
  });
  renderAt(ROUTES.product("nope"));
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  expect(document.title).toBe("Page not found · A-Store");
});

it("a sold-out item can't be added", () => {
  renderAt(ROUTES.product("item-tt-chronograph-leather-strap"));
  const product = main("Chronograph, leather strap");
  expect(within(product).getByText("Sold out", { selector: ".stock" })).toBeInTheDocument();
  expect(within(product).getByRole("button", { name: "Sold out" })).toBeDisabled();
});

it("the stock chip follows the store's low-stock threshold", () => {
  const seed = buildSeed(Date.now());
  const stores = seed.stores.map((store) =>
    store.id === "store-tick-tock" ? { ...store, lowStockAt: 5 } : store,
  );
  renderAt(ROUTES.product("item-tt-diver-watch-steel"), { ...seed, stores });
  expect(within(main("Diver watch, steel")).getByText("Only 5 left", { selector: ".stock" })).toBeInTheDocument();
});
