import { afterEach, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import StorePage from "../StorePage";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";

afterEach(cleanup);

const renderAt = (route: string) =>
  renderWithStore(
    <Routes>
      <Route path={`/${ROUTE_PATTERNS.store}`} element={<StorePage />} />
    </Routes>,
    { route },
  );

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
