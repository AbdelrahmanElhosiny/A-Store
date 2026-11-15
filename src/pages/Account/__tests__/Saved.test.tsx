import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../routes/Index";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { BuyerAccount } from "../../../features/types";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";

const app = <><RouterIndex /><LocationProbe /></>;

beforeEach(() => {
  setViewportWidth(1280);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderAs = (buyerId: string | null, newBuyer = false) => {
  const seed = buildSeed(Date.now());
  const ahmed = seed.accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;
  const accounts = newBuyer
    ? [...seed.accounts, { ...ahmed, id: "acc-new", name: "Sara", wishlist: [] }]
    : seed.accounts;
  return renderWithStore(app, {
    route: ROUTES.accountSaved,
    preloadedState: { ...seed, accounts, session: { ...seed.session, buyerId } },
  });
};
const cards = () => screen.getAllByRole("article");

it("lists saved products", async () => {
  renderAs("acc-ahmed");
  expect(await screen.findByRole("heading", { name: "Saved", level: 2 })).toBeInTheDocument();
  expect(document.title).toBe("Saved · A-Store");
  expect(cards().map((card) => within(card).getByRole("heading", { level: 3 }).textContent))
    .toEqual(["Diver watch, steel", "Linen throw blanket"]);
  expect(within(cards()[1]).getAllByText("Sold out").length).toBeGreaterThan(0);
});

it("unsaving removes the card and updates the header", async () => {
  const user = userEvent.setup();
  const { store } = renderAs("acc-ahmed");
  expect(await screen.findByRole("link", { name: "Saved, 2 items" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save Diver watch, steel" }));
  expect(cards()).toHaveLength(1);
  expect(store.getState().notification.message).toBe("Removed from Saved");
  expect(screen.getByRole("link", { name: "Saved, 1 item" })).toBeInTheDocument();
});

it("empty", async () => {
  renderAs("acc-new", true);
  expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
  expect(screen.getByText("Tap the heart on a product to keep it here.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", ROUTES.home);
});

it("guests are asked to log in", async () => {
  renderAs(null);
  expect(await screen.findByRole("heading", { name: "Log in to see your account" })).toBeInTheDocument();
});

it("account nav", async () => {
  renderAs("acc-ahmed");
  const nav = await screen.findByRole("navigation", { name: "Your account" });
  expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Overview", "Orders", "Saved", "Your addresses", "Payment methods", "Profile",
  ]);
});
