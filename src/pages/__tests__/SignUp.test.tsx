import { afterEach, expect, it } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignUp from "../SignUp";
import { ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";
import { fill } from "../../test/fill";
import { BuyerAccount } from "../../features/types";

afterEach(cleanup);

it("asks for a city", async () => {
  const user = userEvent.setup();
  renderWithStore(<SignUp />, { route: ROUTES.signUp });
  expect(screen.getByRole("textbox", { name: "City" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText("Enter a city")).toBeInTheDocument();
});

it("the city goes into the first, default address", async () => {
  const user = userEvent.setup();
  const { store } = renderWithStore(<SignUp />, { route: ROUTES.signUp });
  await fill(user, screen.getByRole("textbox", { name: "Name" }), "Sara");
  await fill(user, screen.getByRole("textbox", { name: "Delivery address" }), "5 Pyramids Road");
  await fill(user, screen.getByRole("textbox", { name: "City" }), "Giza");
  await fill(user, screen.getByRole("textbox", { name: "ZIP code" }), "12556");
  await fill(user, screen.getByRole("textbox", { name: "Phone" }), "+20 100 000 0042");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => expect(store.getState().session.buyerId).not.toBeNull());
  const state = store.getState();
  const buyer = state.accounts.find(({ id }) => id === state.session.buyerId) as BuyerAccount;
  expect(buyer.name).toBe("Sara");
  expect(buyer.addresses).toHaveLength(1);
  expect(buyer.addresses[0]).toMatchObject({ city: "Giza", label: "Home", isDefault: true, line1: "5 Pyramids Road" });
  expect(buyer.addresses[0].id).toMatch(/^addr-/);
});

it("a failed submit focuses the first field in error", async () => {
  const user = userEvent.setup();
  renderWithStore(<SignUp />, { route: ROUTES.signUp });
  // the first field is fine: focus skips it
  await fill(user, screen.getByRole("textbox", { name: "Name" }), "Sara");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Delivery address" })).toHaveFocus());
});
