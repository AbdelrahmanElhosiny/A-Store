import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { LocationProbe } from "../../test/LocationProbe";
import RouterIndex from "../Index";
import { LEGACY_REDIRECTS, ROUTES } from "../../constant/routes";
import { renderWithStore } from "../../test/renderWithStore";
import { buildSeed } from "../../seed/buildSeed";

const app = <><RouterIndex /><LocationProbe /></>;

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("legacy redirects", () => {
  it.each(Object.entries(LEGACY_REDIRECTS))("redirects %s to %s", async (from, to) => {
    renderWithStore(app, { route: from });
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe(to));
    await within(await screen.findByRole("main")).findAllByRole("heading", { level: 2 });
  });

  it.each([
    ["/buy/cart/", "/cart"],
    ["/sell/track-sold?x=1", "/seller?x=1"],
  ])("preserves queries and accepts trailing slashes: %s", async (from, to) => {
    renderWithStore(app, { route: from });
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe(to));
    await within(await screen.findByRole("main")).findAllByRole("heading", { level: 2 });
  });
});

describe("mode layouts", () => {
  it("renders an unknown buyer URL inside the buyer layout", async () => {
    renderWithStore(app, { route: "/nope" });
    const title = await screen.findByRole("heading", { name: "Page not found" });
    expect(title.closest(".buy")).not.toBeNull();
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Go to the shop" })).toHaveAttribute("href", ROUTES.home);
    expect(within(screen.getByRole("main")).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Home page" })).not.toBeInTheDocument();
  });

  it("guards an unknown seller URL while signed out", async () => {
    renderWithStore(app, { route: `${ROUTES.seller}/nope` });
    expect(await screen.findByRole("heading", { name: "Pick your store" })).toBeInTheDocument();
    expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
  });

  it("renders an unknown seller URL with a return to the seller home", async () => {
    const seed = buildSeed(Date.now());
    renderWithStore(app, {
      route: `${ROUTES.seller}/nope`,
      preloadedState: { ...seed, session: { ...seed.session, sellerId: "acc-mona" } },
    });
    const title = await screen.findByRole("heading", { name: "Page not found" });
    expect(title.closest(".sell")).not.toBeNull();
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Go to the seller centre" })).toHaveAttribute("href", ROUTES.seller);
    expect(within(screen.getByRole("main")).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Home page" })).not.toBeInTheDocument();
  });

  it.each([
    ROUTES.sellerSignUp,
    `${ROUTES.sellerSignUp}/`,
    ROUTES.sellerSignUp.replace("seller", "Seller").replace("sign-up", "Sign-Up"),
  ])("keeps %s available while signed out", async (route) => {
    renderWithStore(app, { route });
    expect(await screen.findByRole("heading", { name: "Create a store" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Store name" })).toBeInTheDocument();
    expect(screen.queryByText("Pick your store")).not.toBeInTheDocument();
  });

  it("renders a category page inside the buyer layout", async () => {
    renderWithStore(app, { route: ROUTES.category("watches") });
    const title = await within(await screen.findByRole("main")).findByRole("heading", { name: "Watches", level: 2 });
    expect(title.closest(".buy")).not.toBeNull();
    expect(screen.getByText("6 results")).toBeInTheDocument();
  });

  it.each([
    [ROUTES.search("a b"), 'Results for "a b"'],
    [ROUTES.product("item-tt-smart-watch"), "Smart watch"],
    [ROUTES.store("tick-tock"), "Tick & Tock"],
  ])("renders %s inside the buyer layout", async (route, title) => {
    renderWithStore(app, { route });
    const heading = await within(await screen.findByRole("main")).findByRole("heading", { name: title, level: 2 });
    expect(heading.closest(".buy")).not.toBeNull();
  });

  it.each([ROUTES.product("unknown-item"), ROUTES.store("nope")])("renders %s as a 404 inside the buyer layout", async (route) => {
    renderWithStore(app, { route });
    const title = await screen.findByRole("heading", { name: "Page not found" });
    expect(title.closest(".buy")).not.toBeNull();
  });

  it("renders an unknown category as a 404 inside the buyer layout", async () => {
    renderWithStore(app, { route: "/c/shoes" });
    const title = await screen.findByRole("heading", { name: "Page not found" });
    expect(title.closest(".buy")).not.toBeNull();
  });
});
