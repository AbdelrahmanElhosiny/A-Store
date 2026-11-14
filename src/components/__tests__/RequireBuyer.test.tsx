import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import RequireBuyer from "../RequireBuyer";
import Addresses from "../../pages/Account/Addresses";
import { ROUTES } from "../../constant/routes";
import { LocationProbe } from "../../test/LocationProbe";
import { renderWithStore } from "../../test/renderWithStore";

afterEach(cleanup);

const renderGuest = () =>
  renderWithStore(
    <>
      <main>
        <Routes>
          <Route
            path={ROUTES.accountAddresses}
            element={<RequireBuyer><Addresses /></RequireBuyer>}
          />
        </Routes>
      </main>
      <LocationProbe />
    </>,
    { route: ROUTES.accountAddresses },
  );

it("asks a guest to log in or create an account", () => {
  renderGuest();
  expect(screen.getByRole("heading", { name: "Log in to see your account", level: 2 })).toBeInTheDocument();
  expect(screen.getByText("Pick a demo buyer or create an account. There's no password.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", ROUTES.signUp);
  expect(document.title).toBe("Log in to see your account · A-Store");
});

it("logging in shows the page at the same path", async () => {
  const user = userEvent.setup();
  const { store } = renderGuest();
  await user.click(screen.getByRole("button", { name: "Log in" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Log in" }));
  await user.click(dialog.getByRole("button", { name: /Log in as Ahmed/ }));
  expect(store.getState().session.buyerId).toBe("acc-ahmed");
  expect(await screen.findByRole("heading", { name: "Your addresses", level: 2 })).toBeInTheDocument();
  expect(screen.getByTestId("location").textContent).toBe(ROUTES.accountAddresses);
  expect(document.title).toBe("Your addresses · A-Store");
});
