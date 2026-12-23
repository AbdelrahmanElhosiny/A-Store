import { afterEach, beforeEach, expect, it } from "vitest";
import { act, cleanup, screen, waitFor, waitForElementToBeRemoved, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useNavigate } from "react-router-dom";
import { HeaderBar } from "../headerStyles";
import BuyerHeader from "../BuyerHeader";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";
import { LocationProbe } from "../../../test/LocationProbe";
import { buildSeed } from "../../../seed/buildSeed";
import { CATEGORIES } from "../../../constant/categories";
import { ROUTES } from "../../../constant/routes";

beforeEach(() => setViewportWidth(360));
afterEach(cleanup);
let navRef: ReturnType<typeof useNavigate>;
const Nav = () => { navRef = useNavigate(); return null; };
const header = <><BuyerHeader /><LocationProbe /><Nav /></>;
const signedIn = () => {
  const seed = buildSeed(0);
  seed.session.buyerId = "acc-ahmed";
  return seed;
};
const inOrder = (elements: HTMLElement[]) => elements.slice(1).forEach((element, i) => {
  expect(elements[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Open menu" }));
  return screen.findByRole("dialog", { name: "Menu" });
};

it("phone row in order", () => {
  renderWithStore(header);
  const menu = screen.getByRole("button", { name: "Open menu" });
  const mode = screen.getByRole("link", { name: "Sell, switch to selling" });
  const login = screen.getByRole("button", { name: "Log in" });
  const search = screen.getByRole("searchbox", { name: "Search A-Store" });
  inOrder([menu, screen.getByRole("link", { name: "A-Store home" }), mode,
    screen.getByRole("link", { name: "Cart, 0 items" }), login, search]);
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveAttribute("aria-controls", "site-menu");
  expect(mode.textContent).toBe("Sell");
  // only the icon shows; the name is its hidden text, not an aria-label
  expect(login).not.toHaveAttribute("aria-label");
  expect(login.querySelector(".visually-hidden")).toHaveTextContent(/^Log in$/);
  expect(search.closest('[data-row="search"]')).not.toBeNull();
  expect(screen.queryByRole("combobox", { name: "Search in" })).toBeNull();
  expect(screen.queryByRole("navigation", { name: "Categories" })).toBeNull();
});
it("drawer opens from the left with focus inside", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const button = screen.getByRole("button", { name: "Open menu" });
  const dialog = await openMenu(user);
  expect(dialog.closest(".MuiDrawer-paper")).toHaveClass("MuiDrawer-paperAnchorLeft", "buy");
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(document.getElementById(button.getAttribute("aria-controls")!)).toBe(dialog);
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Close menu" })).toHaveFocus());
});
it("drawer order: greeting, switch, categories, then account links", async () => {
  const user = userEvent.setup();
  renderWithStore(header, { preloadedState: signedIn() });
  const drawer = within(await openMenu(user));
  const categories = drawer.getByRole("navigation", { name: "Shop by category" });
  expect(within(categories).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]))
    .toEqual([["All categories", ROUTES.search()], ...CATEGORIES.map(({ id, label }) => [label, ROUTES.category(id)])]);
  const links = [
    ["Orders", ROUTES.accountOrders], ["Saved (2)", ROUTES.accountSaved], ["Addresses", ROUTES.accountAddresses], ["Payment methods", ROUTES.accountPayments],
  ].map(([name, href]) => {
    const link = drawer.getByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    return link;
  });
  const mode = drawer.getByRole("link", { name: "Switch to selling" });
  expect(mode.textContent).toBe("Switch to selling");
  inOrder([drawer.getByText("Hello, Ahmed"), mode, categories, drawer.getByRole("separator"),
    ...links, drawer.getByRole("button", { name: "Log out" }), drawer.getByRole("checkbox", { name: "Dark mode" }),
    drawer.getByRole("button", { name: "Reset demo data" })]);
});
it.each(["signed in", "a guest"])("the tour is in the menu, not in the bar, %s", async (who) => {
  const user = userEvent.setup();
  const { store } = renderWithStore(header, { preloadedState: who === "a guest" ? undefined : signedIn() });
  expect(screen.queryByRole("button", { name: "Guided tour" })).toBeNull();
  const drawer = await openMenu(user);
  await user.click(within(drawer).getByRole("button", { name: "Guided tour" }));
  expect(store.getState().tourView.dialog).toBe("button");
  await waitForElementToBeRemoved(drawer);
});
it("guest greeting", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const drawer = within(await openMenu(user));
  expect(drawer.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  expect(drawer.getByRole("link", { name: "Create account" })).toHaveAttribute("href", ROUTES.signUp);
  expect(drawer.queryByRole("link", { name: "Orders" })).toBeNull();
  expect(drawer.queryByRole("link", { name: /^Saved/ })).toBeNull();
});
it("drawer closes after navigation and leaves focus alone", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const button = screen.getByRole("button", { name: "Open menu" });
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  await user.click(within(dialog).getByRole("link", { name: "Watches" }));
  await removed;
  expect(screen.getByTestId("location").textContent).toBe(ROUTES.category("watches"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).not.toBe(button);
});
it("a path change from outside closes it", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  act(() => navRef(ROUTES.category("bags")));
  await removed;
  expect(screen.getByTestId("location").textContent).toBe(ROUTES.category("bags"));
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("Escape returns focus to the menu button", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const button = screen.getByRole("button", { name: "Open menu" });
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  await user.keyboard("{Escape}");
  await removed;
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button).toHaveFocus();
});
it("Log in from the drawer", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  await user.click(within(dialog).getByRole("button", { name: "Log in" }));
  await removed;
  const login = await screen.findByRole("dialog", { name: "Log in" });
  // MUI initially focuses the dialog container, which wraps its paper.
  await waitFor(() => expect(login.closest(".MuiModal-root")).toContainElement(document.activeElement as HTMLElement));
  await user.tab();
  expect(within(login).getByRole("button", { name: "Close" })).toHaveFocus();
  expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
});
it("Reset demo data from the drawer", async () => {
  const user = userEvent.setup();
  renderWithStore(header);
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  await user.click(within(dialog).getByRole("button", { name: "Reset demo data" }));
  await removed;
  const reset = await screen.findByRole("dialog", { name: "Reset demo data" });
  await waitFor(() => expect(reset.closest(".MuiModal-root")).toContainElement(document.activeElement as HTMLElement));
  await user.tab();
  expect(within(reset).getByRole("button", { name: "Close" })).toHaveFocus();
  expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
});

it.each(["Close menu", "backdrop"])("%s returns focus to the menu button", async (target) => {
  const user = userEvent.setup();
  renderWithStore(header);
  const button = screen.getByRole("button", { name: "Open menu" });
  const dialog = await openMenu(user);
  const removed = waitForElementToBeRemoved(dialog);
  await user.click(target === "Close menu"
    ? within(dialog).getByRole("button", { name: "Close menu" })
    : dialog.closest(".MuiDrawer-root")!.querySelector<HTMLElement>(".MuiBackdrop-root")!);
  await removed;
  expect(button).toHaveFocus();
});

it.each(["Log in", "Reset demo data"])("%s returns focus to Open menu after its dialog exits", async (action) => {
  const user = userEvent.setup();
  renderWithStore(header);
  const button = screen.getByRole("button", { name: "Open menu" });
  const drawer = await openMenu(user);
  const drawerRemoved = waitForElementToBeRemoved(drawer);
  await user.click(within(drawer).getByRole("button", { name: action }));
  await drawerRemoved;
  const dialog = await screen.findByRole("dialog", { name: action });
  const removed = waitForElementToBeRemoved(dialog);
  if (action === "Log in") await user.keyboard("{Escape}");
  else await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await removed;
  expect(button).toHaveFocus();
});
it("drawer logout returns focus to Open menu", async () => {
  const user = userEvent.setup();
  renderWithStore(header, { preloadedState: signedIn() });
  const button = screen.getByRole("button", { name: "Open menu" });
  const drawer = await openMenu(user);
  const removed = waitForElementToBeRemoved(drawer);
  await user.click(within(drawer).getByRole("button", { name: "Log out" }));
  await removed;
  expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  expect(button).toHaveFocus();
});
it.each([-1, 1])("history step %s between search queries closes the drawer", async (step) => {
  const user = userEvent.setup();
  renderWithStore(header, { route: ROUTES.search("a") });
  act(() => navRef(ROUTES.search("b")));
  if (step === 1) act(() => navRef(-1));
  const drawer = await openMenu(user);
  const removed = waitForElementToBeRemoved(drawer);
  act(() => navRef(step));
  await removed;
  expect(screen.getByTestId("location")).toHaveTextContent(ROUTES.search(step === -1 ? "a" : "b"));
});
it.each(["phone", "phone seller"])("%s bar accepts an extra trailing action in the same row", (className) => {
  renderWithStore(<HeaderBar className={className} data-testid="bar">
    <button>Menu</button><span>Logo</span><span className="spacer" />
    <button>Mode</button><button>Account</button><button>Cart</button><button>Notifications</button>
  </HeaderBar>);
  const bar = screen.getByTestId("bar");
  expect(getComputedStyle(bar).display).toBe("flex");
  expect(getComputedStyle(bar).flexWrap).toBe("nowrap");
  expect(getComputedStyle(bar.querySelector(".spacer")!).flexGrow).toBe("1");
  expect(bar.lastElementChild).toBe(screen.getByRole("button", { name: "Notifications" }));
});
it("account menu logout on phones returns focus to Open menu", async () => {
  const user = userEvent.setup();
  renderWithStore(header, { preloadedState: signedIn() });
  const button = screen.getByRole("button", { name: "Open menu" });
  await user.click(screen.getByRole("button", { name: "Account menu, Ahmed" }));
  const menu = await screen.findByRole("menu");
  const removed = waitForElementToBeRemoved(menu);
  await user.click(within(menu).getByRole("menuitem", { name: "Log out" }));
  await removed;
  expect(button).toHaveFocus();
});
