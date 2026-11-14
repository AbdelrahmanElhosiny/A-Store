import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import Home from "../Home";
import { renderWithStore } from "../../../test/renderWithStore";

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
