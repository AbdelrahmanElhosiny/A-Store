import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../routes/Index";
import { ROUTES } from "../../constant/routes";
import { buildSeed } from "../../seed/buildSeed";
import { BuyerAccount } from "../../features/types";
import { LocationProbe } from "../../test/LocationProbe";
import { renderWithStore } from "../../test/renderWithStore";
import { setViewportWidth } from "../../test/viewport";

const app = <><RouterIndex /><LocationProbe /></>;
const WATCH = "item-tt-smart-watch";

beforeEach(() => {
  setViewportWidth(1280);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const render = (route: string, buyerId: string | null) => {
  const seed = buildSeed(Date.now());
  return renderWithStore(app, {
    route,
    preloadedState: { ...seed, session: { ...seed.session, buyerId } },
  });
};
const wishlist = (store: ReturnType<typeof render>["store"], id = "acc-ahmed") =>
  (store.getState().accounts.find((account) => account.id === id) as BuyerAccount).wishlist;
const toast = (store: ReturnType<typeof render>["store"]) => store.getState().notification.message;

it("the heart sits outside the card link", async () => {
  render(ROUTES.category("watches"), "acc-ahmed");
  const heart = await screen.findByRole("button", { name: "Save Diver watch, steel" });
  expect(heart).toHaveAttribute("aria-pressed", "true");
  expect(heart.closest("a")).toBeNull();
});

it("toggle", async () => {
  const user = userEvent.setup();
  const { store } = render(ROUTES.product(WATCH), "acc-ahmed");
  const button = await screen.findByRole("button", { name: "Save Smart watch" });
  expect(button).toHaveTextContent("Save");
  expect(button).toHaveAttribute("aria-pressed", "false");
  await user.click(button);
  // the visible word stays in the name (WCAG 2.5.3): the pressed state and
  // the filled heart say it's saved
  expect(button).toHaveTextContent(/^Save$/);
  expect(button).toHaveAttribute("aria-pressed", "true");
  expect(toast(store)).toBe("Added to Saved");
  await user.click(button);
  expect(button).toHaveTextContent(/^Save$/);
  expect(toast(store)).toBe("Removed from Saved");
  expect(screen.getByRole("button", { name: "Save Smart watch" })).toBe(button);
});

it("guest heart asks to log in, then saves", async () => {
  const user = userEvent.setup();
  const { store } = render(ROUTES.product(WATCH), null);
  await user.click(await screen.findByRole("button", { name: "Save Smart watch" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Log in" }));
  await user.click(dialog.getByRole("button", { name: /Log in as Ahmed/ }));
  await waitFor(() => expect(wishlist(store)[0]).toBe(WATCH));
  expect(toast(store)).toBe("Added to Saved");
  expect(await screen.findByRole("button", { name: "Save Smart watch" })).toHaveAttribute("aria-pressed", "true");
});

it("closing the dialog saves nothing", async () => {
  const user = userEvent.setup();
  const { store } = render(ROUTES.product(WATCH), null);
  await user.click(await screen.findByRole("button", { name: "Save Smart watch" }));
  const dialog = await screen.findByRole("dialog", { name: "Log in" });
  await user.click(within(dialog).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
  // log in from the header
  await user.click(screen.getByRole("button", { name: "Log in" }));
  await user.click(await screen.findByRole("menuitem", { name: "Log in" }));
  const second = within(await screen.findByRole("dialog", { name: "Log in" }));
  await user.click(second.getByRole("button", { name: /Log in as Ahmed/ }));
  await waitFor(() => expect(store.getState().session.buyerId).toBe("acc-ahmed"));
  expect(wishlist(store)).toHaveLength(2);
});
