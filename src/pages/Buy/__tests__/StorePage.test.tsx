import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import StorePage from "../StorePage";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";

afterEach(cleanup);

const renderAt = (route: string, preloadedState?: ReturnType<typeof buildSeed>) =>
  renderWithStore(
    <Routes>
      <Route path={`/${ROUTE_PATTERNS.store}`} element={<StorePage />} />
    </Routes>,
    { route, preloadedState },
  );
// the seed with a banner picture on Tick & Tock
const withBanner = () => {
  const seed = buildSeed(Date.now());
  seed.stores = seed.stores.map((store) =>
    store.slug === "tick-tock" ? { ...store, banner: "/banner-tick-tock.webp" } : store,
  );
  return seed;
};

it("shows the store and its products, without a store filter", () => {
  setViewportWidth(1280);
  renderAt(ROUTES.store("tick-tock"));
  expect(screen.getByRole("heading", { name: "Tick & Tock", level: 2 })).toBeInTheDocument();
  expect(screen.getByText("Watches that keep up with you.")).toBeInTheDocument();
  expect(screen.getByText(/^Since [A-Z][a-z]+ \d{4}$/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Products", level: 2 })).toBeInTheDocument();
  expect(screen.getByText("8 results")).toBeInTheDocument();
  // the other filters are there; the store one isn't
  expect(screen.getByRole("group", { name: "Availability" })).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Store" })).toBeNull();
  expect(document.title).toBe("Tick & Tock · A-Store");
});

it("unknown store is a 404", () => {
  renderAt(ROUTES.store("nope"));
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

it("no banner picture: a band in the store's colour with its letter", () => {
  const { container } = renderAt(ROUTES.store("tick-tock"));
  expect(container.querySelector("img.banner")).toBeNull();
  expect(container.querySelector(".band .letter")).toHaveTextContent("T");
});

it("shows the banner picture, and the band if it fails to load", () => {
  const { container } = renderAt(ROUTES.store("tick-tock"), withBanner());
  const banner = container.querySelector("img.banner");
  expect(banner).toHaveAttribute("src", "/banner-tick-tock.webp");
  expect(container.querySelector(".band")).toBeNull();
  fireEvent.error(banner!);
  expect(container.querySelector("img.banner")).toBeNull();
  expect(container.querySelector(".band .letter")).toHaveTextContent("T");
});

it("a product with variants at different prices reads \"from\"", () => {
  setViewportWidth(1280);
  renderAt(ROUTES.store("carry-co"));
  const tote = screen.getByRole("heading", { name: "Canvas tote" }).closest("article")!;
  expect(within(tote).getByText("from $29")).toBeInTheDocument();
});

it("shows the store's rating under the tagline", () => {
  renderAt(ROUTES.store("tick-tock"));
  const rating = screen.getByText("4.5 out of 5 (2 reviews)");
  const tagline = screen.getByText("Watches that keep up with you.");
  expect(tagline.compareDocumentPosition(rating) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
