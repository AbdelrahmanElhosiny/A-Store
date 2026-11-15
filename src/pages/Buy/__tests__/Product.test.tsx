import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import Product from "../Product";
import { ADDED_MS } from "../../../components/CartControl";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { selectCartCount } from "../../../features/selectors";
import { BuyerAccount, ItemStatus } from "../../../features/types";
import { renderWithStore } from "../../../test/renderWithStore";
import { LocationProbe } from "../../../test/LocationProbe";
import { formatDay } from "../../../utils/formatWhen";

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
  // the name's link (a card with variants also links to "Choose options")
  cards.forEach((card) =>
    expect(within(card).getAllByRole("link")[0].getAttribute("href")).toMatch(/^\/p\/item-tt-/),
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

// -------- variants --------
const TOTE = "item-cc-canvas-tote";
const CASE = "item-ps-clear-phone-case";
const renderWithProbe = (route: string) =>
  renderWithStore(
    <>
      <Routes>
        <Route path={`/${ROUTE_PATTERNS.product}`} element={<Product />} />
      </Routes>
      <LocationProbe />
    </>,
    { route },
  );
const location = () => screen.getByTestId("location").textContent;
const group = (name: string) => within(main("Canvas tote")).getByRole("radiogroup", { name });

it("variant picker", () => {
  renderWithProbe(ROUTES.product(TOTE));
  expect(within(group("Size")).getByRole("radio", { name: "Standard" })).toBeChecked();
  expect(within(group("Colour")).getByRole("radio", { name: "Natural" })).toBeChecked();
  expect(within(main("Canvas tote")).getByText("$29", { selector: ".price" })).toBeInTheDocument();
  expect(within(main("Canvas tote")).getByText("10 in stock", { selector: ".stock" })).toBeInTheDocument();
});

it("picking a value picks the variant", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const { store } = renderWithProbe(ROUTES.product(TOTE));
  await user.click(within(group("Size")).getByRole("radio", { name: "Large" }));
  const tote = main("Canvas tote");
  expect(within(tote).getByText("$35", { selector: ".price" })).toBeInTheDocument();
  expect(within(tote).getByText("5 in stock", { selector: ".stock" })).toBeInTheDocument();
  expect(location()).toMatch(/\?variant=item-cc-canvas-tote-v3$/);
  await user.click(within(group("Colour")).getByRole("radio", { name: "Black" }));
  expect(within(tote).getByText("Only 3 left", { selector: ".stock" })).toBeInTheDocument();
  expect(location()).toMatch(/\?variant=item-cc-canvas-tote-v4$/);
  await user.click(within(tote).getByRole("button", { name: "Add to cart" }));
  expect(store.getState().session.guestCart).toEqual([
    { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
  ]);
});

it("a sold-out variant", async () => {
  const user = userEvent.setup();
  renderWithProbe(ROUTES.product(CASE));
  const product = main("Clear phone case");
  const size = within(product).getByRole("radiogroup", { name: "Size" });
  expect(within(size).getByRole("radio", { name: "6.1 inch" })).toBeChecked();
  // still selectable, so the buyer sees why
  await user.click(within(size).getByRole("radio", { name: "5.8 inch" }));
  expect(within(size).getByRole("radio", { name: "5.8 inch" })).toBeChecked();
  expect(within(product).getByRole("button", { name: "Sold out" })).toBeDisabled();
  expect(within(product).getByText("Sold out", { selector: ".stock" })).toBeInTheDocument();
});

it("unknown variant param falls back", () => {
  renderWithProbe(`${ROUTES.product(CASE)}?variant=zzz`);
  const size = within(main("Clear phone case")).getByRole("radiogroup", { name: "Size" });
  expect(within(size).getByRole("radio", { name: "6.1 inch" })).toBeChecked();
});

it("a variant param picks that variant", () => {
  renderWithProbe(`${ROUTES.product(TOTE)}?variant=${TOTE}-v4`);
  expect(within(group("Size")).getByRole("radio", { name: "Large" })).toBeChecked();
  expect(within(group("Colour")).getByRole("radio", { name: "Black" })).toBeChecked();
});

it("a card with variants links to its options instead of adding", () => {
  renderAt(ROUTES.product("item-tt-smart-watch"));
  const more = screen.getByRole("region", { name: "More from Tick & Tock" });
  const strap = within(more).getByRole("heading", { name: "Leather watch strap, 20 mm" }).closest("article")!;
  expect(within(strap).getByRole("link", { name: "Choose options for Leather watch strap, 20 mm" })).toHaveAttribute(
    "href",
    ROUTES.product("item-tt-leather-watch-strap-20-mm"),
  );
  expect(within(strap).queryByRole("button", { name: "Add to cart" })).toBeNull();
});

it("shows what the store charges for delivery", () => {
  renderAt(ROUTES.product("item-cc-canvas-tote"));
  expect(screen.getByText("Delivery $5, free over $50")).toBeInTheDocument();
  cleanup();
  renderAt(ROUTES.product("item-tt-smart-watch"));
  expect(screen.getByText("Free delivery")).toBeInTheDocument();
});

// ---- recently viewed ----
const AHMED = "acc-ahmed";
const asBuyer = (buyerId: string | null) => {
  const seed = buildSeed(Date.now());
  return { ...seed, session: { ...seed.session, buyerId } };
};
const ahmedList = (store: { getState: () => ReturnType<typeof buildSeed> }) =>
  (store.getState().accounts.find(({ id }) => id === AHMED) as BuyerAccount).recentlyViewed;

it("opening a product records it", () => {
  const { store } = renderAt(ROUTES.product("item-tt-smart-watch"), asBuyer(AHMED));
  expect(ahmedList(store)[0]).toBe("item-tt-smart-watch");
  const row = screen.getByRole("region", { name: "Recently viewed" });
  expect(within(row).getAllByRole("article")).toHaveLength(3);
  ["Wireless earbuds", "Weekender duffel", "Pour-over coffee set"].forEach((name) =>
    expect(within(row).getByRole("heading", { name, level: 3 })).toBeInTheDocument(),
  );
  expect(within(row).queryByRole("heading", { name: "Smart watch" })).not.toBeInTheDocument();
  const more = screen.getByRole("region", { name: "More from Tick & Tock" });
  expect(more.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("guests aren't tracked", () => {
  const preloaded = asBuyer(null);
  const { store } = renderAt(ROUTES.product("item-tt-smart-watch"), preloaded);
  expect(screen.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  expect(store.getState().accounts).toBe(preloaded.accounts);
});

it("a 404 records nothing", () => {
  const preloaded = asBuyer(AHMED);
  const { store } = renderAt(ROUTES.product("nope"), preloaded);
  expect(store.getState().accounts).toBe(preloaded.accounts);
});

it("StrictMode records once", () => {
  const { store } = renderWithStore(
    <React.StrictMode>
      <Routes>
        <Route path={`/${ROUTE_PATTERNS.product}`} element={<Product />} />
      </Routes>
    </React.StrictMode>,
    { route: ROUTES.product("item-tt-smart-watch"), preloadedState: asBuyer(AHMED) },
  );
  expect(ahmedList(store).filter((id) => id === "item-tt-smart-watch")).toHaveLength(1);
});

it("the rating and the customer reviews", () => {
  const { store } = renderAt(ROUTES.product("item-tt-field-watch-38-mm"));
  const review = store.getState().reviews.find(({ id }) => id === "rev-A-10001-tt-1")!;
  expect(within(main("Field watch, 38 mm")).getByText("5.0 out of 5 (1 review)")).toBeInTheDocument();

  const reviews = screen.getByRole("region", { name: "Customer reviews" });
  expect(within(reviews).getByRole("heading", { name: "Customer reviews", level: 3 })).toBeInTheDocument();
  expect(within(reviews).getByRole("img", { name: "5 out of 5 stars" })).toBeInTheDocument();
  expect(within(reviews).getByText("Ahmed")).toBeInTheDocument();
  expect(within(reviews).getByText(formatDay(review.createdAt))).toBeInTheDocument();
  expect(
    within(reviews).getByText("Light on the wrist and easy to read at night. The strap softened after a week."),
  ).toBeInTheDocument();
  expect(within(reviews).getByText("Reply from Tick & Tock")).toBeInTheDocument();
  expect(within(reviews).getByText("Thank you, Ahmed. Glad it suits you.")).toBeInTheDocument();

  // after the delivery text, before More from
  const delivery = within(main("Field watch, 38 mm")).getByText("Free delivery");
  const more = screen.getByRole("region", { name: "More from Tick & Tock" });
  expect(delivery.compareDocumentPosition(reviews) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(reviews.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("no reviews yet", () => {
  renderAt(ROUTES.product("item-tt-smart-watch"));
  expect(within(main()).getByText("No reviews yet")).toBeInTheDocument();
  const reviews = screen.getByRole("region", { name: "Customer reviews" });
  expect(within(reviews).getByText("No reviews yet. Reviews come from buyers after delivery.")).toBeInTheDocument();
  expect(within(reviews).queryByRole("listitem")).toBeNull();
});
