import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import { renderWithStore } from "../../../test/renderWithStore";
import { buildSeed } from "../../../seed/buildSeed";
import { ROUTES } from "../../../constant/routes";
import RouterIndex from "../../../routes/Index";
import TrackSold from "../TrackSold";

const seed = buildSeed(0);
const preloadedState = { ...seed, session: { ...seed.session, sellerId: "acc-laila" } };
beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("Hearth Lane's products table lists only its six products", async () => {
  renderWithStore(<RouterIndex />, { route: ROUTES.sellerProducts, preloadedState });
  await screen.findByRole("heading", { name: "Products", level: 2 });
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(7);
  for (const item of seed.items) {
    expect(Boolean(table.queryByRole("link", { name: item.name }))).toBe(item.storeId === "store-hearth-lane");
  }
});
it("sold rows and totals use only Hearth Lane shipments, including mixed-store orders", () => {
  renderWithStore(<TrackSold />, { route: ROUTES.seller, preloadedState });
  const shipments = seed.orders.flatMap((order) => order.shipments.filter(({ storeId }) => storeId === "store-hearth-lane"));
  const units = shipments.flatMap(({ lines }) => lines).reduce((sum, line) => sum + line.quantity, 0);
  expect(screen.getByText(/units sold in/)).toHaveTextContent(`${units} units sold in ${shipments.length} orders`);
  for (const item of seed.items.filter(({ storeId }) => storeId !== "store-hearth-lane")) expect(screen.queryByText(item.name)).not.toBeInTheDocument();
});
