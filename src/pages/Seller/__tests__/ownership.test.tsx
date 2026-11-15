import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import { renderWithStore } from "../../../test/renderWithStore";
import { buildSeed } from "../../../seed/buildSeed";
import { ROUTES } from "../../../constant/routes";
import RouterIndex from "../../../routes/Index";

const seed = buildSeed(0);
const preloadedState = { ...seed, session: { ...seed.session, sellerId: "acc-laila" } };
beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
it("Hearth Lane's products table lists only its six products", async () => {
  renderWithStore(<RouterIndex />, { route: ROUTES.sellerProducts, preloadedState });
  await screen.findByRole("heading", { name: "Products", level: 2 });
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(7);
  for (const item of seed.items) {
    expect(Boolean(table.queryByRole("link", { name: item.name }))).toBe(item.storeId === "store-hearth-lane");
  }
});
it("Hearth Lane's dashboard counts only its shipments, including mixed-store orders", async () => {
  // a fixed clock (the orders tests' fake timers); seed times count back
  // from it, and the dashboard's periods end at it
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.setSystemTime(new Date(2026, 10, 13, 15, 30));
  const fresh = buildSeed(Date.now());
  renderWithStore(<RouterIndex />, {
    route: `${ROUTES.seller}?period=all`,
    preloadedState: { ...fresh, session: { ...fresh.session, sellerId: "acc-laila" } },
  });
  await screen.findByRole("heading", { name: "Hearth Lane", level: 2 });
  const sales = within(screen.getByRole("region", { name: "Sales" }));
  const figures = Object.fromEntries(
    sales.getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );
  expect(figures).toEqual({ Revenue: "$217", Orders: "4", "Units sold": "9", "Average order": "$54.25" });
  const recent = within(screen.getByRole("region", { name: "Recent orders" }));
  expect(recent.getAllByRole("link", { name: /^A-/ }).map((link) => link.textContent)).toEqual(
    ["A-10011", "A-10010", "A-10006", "A-10002"],
  );
  for (const item of seed.items.filter(({ storeId }) => storeId !== "store-hearth-lane")) {
    expect(screen.queryByText(item.name)).not.toBeInTheDocument();
  }
});
