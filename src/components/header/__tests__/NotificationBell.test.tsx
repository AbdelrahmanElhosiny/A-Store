import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BuyerHeader from "../BuyerHeader";
import SellerHeader from "../SellerHeader";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";
import { LocationProbe } from "../../../test/LocationProbe";
import { liveOrder } from "../../../test/sellerState";
import { buildSeed } from "../../../seed/buildSeed";
import { addOrder } from "../../../features/ordersSlice";
import { ROUTES } from "../../../constant/routes";

beforeEach(() => setViewportWidth(1280));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const buyerHeader = <><BuyerHeader /><LocationProbe /></>;
const sellerHeader = <><SellerHeader /><LocationProbe /></>;
const signedIn = (now = Date.now()) => {
  const seed = buildSeed(now);
  seed.session.buyerId = "acc-ahmed";
  seed.session.sellerId = "acc-mona";
  return seed;
};
const inOrder = (elements: HTMLElement[]) => elements.slice(1).forEach((element, i) => {
  expect(elements[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
const bell = (name: string | RegExp = /^Notifications/) => screen.getByRole("button", { name });

it("no bell for a guest", () => {
  renderWithStore(buyerHeader);
  expect(screen.queryByRole("button", { name: /Notifications/ })).toBeNull();
  cleanup();
  renderWithStore(sellerHeader, { route: ROUTES.seller });
  expect(screen.queryByRole("button", { name: /Notifications/ })).toBeNull();
});

it("buyer bell in row 1", () => {
  renderWithStore(buyerHeader, { preloadedState: signedIn() });
  const button = bell("Notifications, 2 unread");
  inOrder([
    screen.getByRole("link", { name: "Switch to selling" }),
    button,
    screen.getByRole("link", { name: "Saved, 2 items" }),
    screen.getByRole("link", { name: "Cart, 0 items" }),
    screen.getByRole("button", { name: "Account menu, Ahmed" }),
  ]);
  expect(button.querySelector(".MuiBadge-badge")?.textContent).toBe("2");
  expect(button).toHaveAttribute("id", "notifications-button");
  expect(button).toHaveAttribute("aria-haspopup", "menu");
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).not.toHaveAttribute("aria-controls");

  cleanup();
  setViewportWidth(360);
  renderWithStore(buyerHeader, { preloadedState: signedIn() });
  const mode = screen.getByRole("link", { name: "Sell, switch to selling" });
  inOrder([
    screen.getByRole("link", { name: "A-Store home" }),
    mode, bell("Notifications, 2 unread"),
    screen.getByRole("link", { name: "Cart, 0 items" }),
    screen.getByRole("button", { name: "Account menu, Ahmed" }),
  ]);
  expect(mode.textContent).toBe("Sell");
});

it("opening marks read but keeps New until closed", async () => {
  const start = Date.now();
  const user = userEvent.setup();
  const { store } = renderWithStore(buyerHeader, { preloadedState: signedIn() });
  const button = bell("Notifications, 2 unread");
  await user.click(button);
  const menu = await screen.findByRole("menu");
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(button).toHaveAttribute("aria-controls", menu.id);
  expect(menu).toHaveAttribute("aria-labelledby", "notifications-button");
  const items = within(menu).getAllByRole("menuitem");
  expect(items).toHaveLength(8);
  expect(items[0]).toHaveTextContent(/^Your City backpack was delivered/);
  expect(items[0]).toHaveAttribute("href", "/account/orders/order-A-10007");
  expect(items.filter((item) => item.textContent?.includes("New"))).toHaveLength(2);
  const ahmed = store.getState().accounts.find(({ id }) => id === "acc-ahmed")!;
  expect(ahmed.notificationsSeenAt).toBeGreaterThanOrEqual(start);

  // the menu fades out with its New tags still on
  fireEvent.keyDown(menu, { key: "Escape" });
  const closing = document.getElementById("notifications-menu")!;
  expect(within(closing).getAllByText("New")).toHaveLength(2);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(button).toHaveAccessibleName("Notifications");
  expect(button.querySelector(".MuiBadge-badge")).toBeNull();
  // focus comes back once the fade-out has finished
  await waitFor(() => expect(button).toHaveFocus());
  expect(button).toHaveAttribute("aria-expanded", "false");

  await user.click(button);
  const again = await screen.findByRole("menu");
  expect(within(again).getAllByRole("menuitem").filter((item) => item.textContent?.includes("New"))).toHaveLength(0);
});

it("seller bell", async () => {
  const user = userEvent.setup();
  renderWithStore(sellerHeader, { preloadedState: signedIn(), route: ROUTES.seller });
  const button = bell("Notifications, 2 unread");
  const mode = screen.getByRole("link", { name: "Switch to shopping" });
  const account = screen.getByRole("button", { name: "Account menu, Mona" });
  inOrder([mode, button, account]);
  expect(button.nextElementSibling).toBe(account);
  await user.click(button);
  const menu = await screen.findByRole("menu");
  const [first] = within(menu).getAllByRole("menuitem");
  expect(first).toHaveTextContent(/^New order A-10013/);
  expect(first).toHaveAttribute("href", "/seller/orders/order-A-10013");
  expect(menu.closest(".MuiPaper-root")).toHaveClass("sell");
});

it("an item opens its order", async () => {
  const user = userEvent.setup();
  renderWithStore(buyerHeader, { preloadedState: signedIn() });
  await user.click(bell());
  const menu = await screen.findByRole("menu");
  await user.click(within(menu).getAllByRole("menuitem")[0]);
  expect(screen.getByTestId("location").textContent).toBe(ROUTES.accountOrder("order-A-10007"));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

it("the count rises when a delivery lands", () => {
  vi.useFakeTimers();
  const T = Date.UTC(2026, 10, 13, 12);
  vi.setSystemTime(T);
  const seed = signedIn(T);
  seed.accounts.find(({ id }) => id === "acc-ahmed")!.notificationsSeenAt = T;
  const { store } = renderWithStore(buyerHeader, { preloadedState: seed });
  // the idle prefetches settle before the timers are counted
  act(() => { vi.advanceTimersByTime(1_000); });
  const before = vi.getTimerCount();
  const now = Date.now();
  act(() => {
    store.dispatch(addOrder(liveOrder(now - 60_000, [{
      status: "shipped",
      history: [
        { status: "placed", at: now - 60_000 },
        { status: "packed", at: now - 30_000 },
        { status: "shipped", at: T - 5_000 },
      ],
      carrier: "Nile Express",
      trackingNo: "NE123456789",
      deliverAt: now + 5_000,
    }])));
  });
  expect(bell()).toHaveAccessibleName("Notifications");
  expect(vi.getTimerCount()).toBeGreaterThan(before);
  act(() => { vi.advanceTimersByTime(5_000); });
  expect(bell()).toHaveAccessibleName("Notifications, 1 unread");
  act(() => { vi.advanceTimersByTime(2_000); });
  expect(vi.getTimerCount()).toBe(before);
});
