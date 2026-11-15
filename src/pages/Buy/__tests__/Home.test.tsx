import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import Home from "../Home";
import BuyCard from "../../../components/BuyCard";
import { renderWithStore } from "../../../test/renderWithStore";
import { buildSeed } from "../../../seed/buildSeed";

afterEach(cleanup);

const linksTo = (prefix: string) =>
  screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith(prefix));

it("store home: hero, categories, stores and new arrivals", () => {
  const { container } = renderWithStore(<Home />);
  expect(document.title).toBe("Shop · A-Store");

  const hero = container.querySelector("picture img");
  expect(hero).toHaveAttribute("fetchpriority", "high");
  expect(hero).toHaveAttribute("loading", "eager");
  expect(screen.getByRole("heading", { name: "Four small stores, one cart", level: 2 })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Shop all products" })).toHaveAttribute("href", "/search");

  const categories = linksTo("/c/");
  expect(categories).toHaveLength(6);
  expect(categories.find((link) => link.getAttribute("href") === "/c/watches")).toHaveTextContent("6 products");

  const stores = linksTo("/store/");
  expect(stores).toHaveLength(4);
  expect(stores.find((link) => link.textContent?.includes("Hearth Lane"))).toHaveTextContent("6 products");

  const arrivals = screen.getByRole("region", { name: "New arrivals" });
  const cards = within(arrivals).getAllByRole("article");
  expect(cards).toHaveLength(8);
  cards.forEach((card) => {
    const link = within(card).getByRole("link");
    expect(link.getAttribute("href")).toMatch(/^\/p\/item-/);
    expect(link).toHaveTextContent(within(card).getByRole("heading", { level: 3 }).textContent!);
  });
  expect(within(arrivals).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/search?sort=newest");
});

it("Deals row", () => {
  renderWithStore(<Home />);
  const deals = screen.getByRole("region", { name: "Deals" });
  const cards = within(deals).getAllByRole("article");
  expect(cards).toHaveLength(5);
  expect(within(cards[0]).getByRole("heading", { level: 3 })).toHaveTextContent("Canvas tote");
  expect(within(deals).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/search?sale=1");
});

it("Deals sits after Shop by category", () => {
  renderWithStore(<Home />);
  const heading = (name: string) => screen.getByRole("heading", { name, level: 2 });
  const follows = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  expect(follows(heading("Shop by category"), heading("Deals"))).toBe(true);
  expect(follows(heading("Deals"), heading("Our stores"))).toBe(true);
});

it("no deals, no row", () => {
  const seed = buildSeed(Date.now());
  seed.items.forEach((item) => delete item.compareAtPrice);
  renderWithStore(<Home />, { preloadedState: seed });
  expect(screen.queryByRole("heading", { name: "Deals" })).toBeNull();
});

const asBuyer = (buyerId: string | null) => {
  const seed = buildSeed(Date.now());
  return { ...seed, session: { ...seed.session, buyerId } };
};

it("Recently viewed row", () => {
  renderWithStore(<Home />, { preloadedState: asBuyer("acc-ahmed") });
  const row = screen.getByRole("region", { name: "Recently viewed" });
  const cards = within(row).getAllByRole("article");
  expect(cards).toHaveLength(3);
  expect(within(cards[0]).getByRole("heading", { level: 3 })).toHaveTextContent("Wireless earbuds");
  const sections = Array.from(document.querySelectorAll("section"));
  expect(sections[sections.length - 1]).toBe(row);
  const arrivals = screen.getByRole("region", { name: "New arrivals" });
  expect(arrivals.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("no row for a guest or an empty list", () => {
  const { unmount } = renderWithStore(<Home />, { preloadedState: asBuyer(null) });
  expect(screen.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  unmount();
  renderWithStore(<Home />, { preloadedState: asBuyer("acc-omar") });
  expect(screen.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
});

it("ratings on the store and product cards", () => {
  renderWithStore(<Home />);
  const carry = linksTo("/store/").find((link) => link.textContent?.includes("Carry Co."))!;
  expect(within(carry).getByLabelText("Rated 4.3 out of 5 from 3 reviews")).toHaveTextContent("4.3 (3)");
  const deals = screen.getByRole("region", { name: "Deals" });
  const field = within(deals)
    .getAllByRole("article")
    .find((card) => within(card).queryByRole("heading", { name: "Field watch, 38 mm" }))!;
  expect(within(field).getByLabelText("Rated 5.0 out of 5 from 1 review")).toHaveTextContent("5.0 (1)");
  // under the name
  const name = within(field).getByRole("heading", { level: 3 });
  expect(
    name.compareDocumentPosition(within(field).getByLabelText(/^Rated/)) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("an unrated item's card has no rating", () => {
  const seed = buildSeed(Date.now());
  const smartWatch = seed.items.find(({ id }) => id === "item-tt-smart-watch")!;
  renderWithStore(<BuyCard item={smartWatch} />, { preloadedState: seed });
  expect(screen.getByRole("heading", { name: "Smart watch" })).toBeInTheDocument();
  expect(screen.queryByLabelText(/^Rated/)).toBeNull();
});
