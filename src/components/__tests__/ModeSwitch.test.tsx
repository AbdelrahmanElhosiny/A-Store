import { afterEach, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import ModeSwitch from "../ModeSwitch";
import useRememberPath from "../../hooks/useRememberPath";
import { ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";

afterEach(cleanup);
const Harness = ({ compact = false }) => {
  useRememberPath();
  const { pathname, search } = useLocation();
  return <><ModeSwitch compact={compact} /><output>{pathname + search}</output></>;
};
it("offers the seller home from a buyer category", () => {
  renderWithStore(<Harness />, { route: ROUTES.category("watches") });
  expect(screen.getByRole("link", { name: "Switch to selling" })).toHaveAttribute("href", ROUTES.seller);
});
it("remembers the seller query when switching away and back", async () => {
  const user = userEvent.setup();
  const route = `${ROUTES.sellerOrders}?tab=to-ship`;
  const { store } = renderWithStore(<Harness />, { route });
  expect(store.getState().session.lastPath.seller).toBe(route);
  await user.click(screen.getByRole("link", { name: "Switch to shopping" }));
  expect(screen.getByRole("link", { name: "Switch to selling" })).toHaveAttribute("href", route);
  await user.click(screen.getByRole("link", { name: "Switch to selling" }));
  expect(screen.getByRole("status")).toHaveTextContent(route);
});
it("uses short compact text, with names that start with it", async () => {
  const user = userEvent.setup();
  renderWithStore(<Harness compact />);
  // the word on screen leads the name (WCAG 2.5.3, label in name)
  expect(screen.getByRole("link", { name: "Sell, switch to selling" })).toHaveTextContent(/^Sell$/);
  await user.click(screen.getByRole("link", { name: "Sell, switch to selling" }));
  expect(screen.getByRole("link", { name: "Shop, switch to shopping" })).toHaveTextContent(/^Shop$/);
});
