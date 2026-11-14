import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocationProbe } from "../../test/LocationProbe";
import RouterIndex from "../Index";
import { ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";
import { saveState, loadState } from "../../app/persist";
import { buildSeed } from "../../seed/buildSeed";

// In a file of its own: in redirects.test.tsx the tests before it slowed it
// past the 5 s default (it runs in about a second alone).
const app = <><RouterIndex /><LocationProbe /></>;

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("mode sessions across navigation", () => {
  it("keeps the guest cart, both logins and remembered query independent, including a saved-data reload", async () => {
    const user = userEvent.setup();
    const seed = buildSeed(0);
    const route = `${ROUTES.sellerOrders}?tab=to-ship`;
    const cart = [{ itemId: "item-hl-ceramic-mug", quantity: 1 }];
    const { store, unmount } = renderWithStore(app, {
      route,
      preloadedState: { ...seed, session: { ...seed.session, guestCart: cart } },
    });
    await user.click(await screen.findByRole("button", { name: "Hearth Lane" }));
    const heading = await screen.findByRole("heading", { name: "Orders", level: 2 });
    expect(await screen.findByText("Logged in to Hearth Lane")).toBeVisible();
    await waitFor(() => expect(heading).toHaveFocus());
    expect(store.getState().session).toMatchObject({ buyerId: null, sellerId: "acc-laila", guestCart: cart });
    expect(screen.getByRole("link", { name: "A-Store seller centre home" })).toHaveAttribute("href", ROUTES.seller);
    await user.click(screen.getByRole("link", { name: "Switch to shopping" }));
    await user.click(await screen.findByRole("button", { name: "Log in" }));
    await user.click(await screen.findByRole("menuitem", { name: "Log in" }));
    await user.click(await screen.findByRole("button", { name: /Log in as Ahmed/ }));
    expect(store.getState().session.buyerId).toBe("acc-ahmed");
    await user.click(await screen.findByRole("link", { name: "Switch to selling" }));
    await screen.findByRole("heading", { name: "Orders", level: 2 });
    expect(screen.getByTestId("location").textContent).toBe(route);
    expect(screen.getByText("Hearth Lane")).toBeInTheDocument();
    expect(saveState(store.getState())).toBe(true);
    const saved = loadState().state;
    expect(saved?.session).toMatchObject({ buyerId: "acc-ahmed", sellerId: "acc-laila", lastPath: { seller: route } });
    unmount();
    const reloaded = renderWithStore(app, { route, preloadedState: saved });
    await user.click(await screen.findByRole("button", { name: "Account menu, Laila" }));
    await user.click(await screen.findByRole("menuitem", { name: "Log out" }));
    await screen.findByRole("heading", { name: "Pick your store" });
    await user.click(screen.getByRole("link", { name: "Switch to shopping" }));
    await screen.findByRole("button", { name: "Hello, Ahmed" });
    expect(reloaded.store.getState().session).toMatchObject({ buyerId: "acc-ahmed", sellerId: null });
    const buyer = reloaded.store.getState().accounts.find(({ id }) => id === "acc-ahmed");
    expect(buyer?.role === "buyer" && buyer.cart).toEqual(cart);
  });
});
