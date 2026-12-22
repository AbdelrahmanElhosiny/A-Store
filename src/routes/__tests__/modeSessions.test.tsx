import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocationProbe } from "../../test/LocationProbe";
import RouterIndex from "../Index";
import { ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";
import { saveState, loadState } from "../../app/persist";
import { buildSeed } from "../../seed/buildSeed";

// In a file of its own. The journey takes about a second alone and two to
// three times that in the full suite, so each step is kept cheap.
const app = <><RouterIndex /><LocationProbe /></>;
// The header's own controls, looked up in the header: a query over the whole
// page also walks every product card on the shop home.
const header = () => within(document.querySelector<HTMLElement>("header.nav-bar")!);
// waits for it: the header is swapped when the side changes
const inHeader = (role: string, name: string) =>
  waitFor(() => header().getByRole(role, { name }));

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("mode sessions across navigation", () => {
  it("keeps the guest cart, both logins and remembered query independent, including a saved-data reload", async () => {
    // no pause between steps
    const user = userEvent.setup({ delay: null });
    const seed = buildSeed(0);
    const route = `${ROUTES.sellerOrders}?tab=to-ship`;
    const cart = [{ itemId: "item-hl-ceramic-mug", quantity: 1 }];
    const { store, unmount } = renderWithStore(app, {
      route,
      // the shop side opens on the cart, a lighter page than the shop home
      preloadedState: { ...seed, session: { ...seed.session, guestCart: cart, lastPath: { ...seed.session.lastPath, buyer: ROUTES.cart } } },
    });
    await user.click(await screen.findByRole("button", { name: "Hearth Lane" }));
    const heading = await screen.findByRole("heading", { name: "Orders", level: 2 });
    expect(await screen.findByText("Logged in to Hearth Lane")).toBeVisible();
    await waitFor(() => expect(heading).toHaveFocus());
    expect(store.getState().session).toMatchObject({ buyerId: null, sellerId: "acc-laila", guestCart: cart });
    expect(header().getByRole("link", { name: "A-Store seller centre home" })).toHaveAttribute("href", ROUTES.seller);
    await user.click(header().getByRole("link", { name: "Switch to shopping" }));
    await user.click(await inHeader("button", "Log in"));
    await user.click(await screen.findByRole("menuitem", { name: "Log in" }));
    await user.click(await screen.findByRole("button", { name: /Log in as Ahmed/ }));
    expect(store.getState().session.buyerId).toBe("acc-ahmed");
    await user.click(await inHeader("link", "Switch to selling"));
    await screen.findByRole("heading", { name: "Orders", level: 2 });
    expect(screen.getByTestId("location").textContent).toBe(route);
    expect(screen.getByText("Hearth Lane")).toBeInTheDocument();
    expect(saveState(store.getState())).toBe(true);
    const saved = loadState().state;
    expect(saved?.session).toMatchObject({ buyerId: "acc-ahmed", sellerId: "acc-laila", lastPath: { seller: route } });
    unmount();
    const reloaded = renderWithStore(app, { route, preloadedState: saved });
    await user.click(await inHeader("button", "Account menu, Laila"));
    await user.click(await screen.findByRole("menuitem", { name: "Log out" }));
    await screen.findByRole("heading", { name: "Pick your store" });
    await user.click(header().getByRole("link", { name: "Switch to shopping" }));
    await inHeader("button", "Account menu, Ahmed");
    expect(reloaded.store.getState().session).toMatchObject({ buyerId: "acc-ahmed", sellerId: null });
    const buyer = reloaded.store.getState().accounts.find(({ id }) => id === "acc-ahmed");
    expect(buyer?.role === "buyer" && buyer.cart).toEqual(cart);
  });
});
