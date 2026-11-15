import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Addresses from "../Addresses";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { fill } from "../../../test/fill";
import { BuyerAccount } from "../../../features/types";

// fake timers: closing dialogs animate out without real waits
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
// lets a closing dialog finish, so the page is no longer aria-hidden
const finishTransitions = () => act(() => { vi.advanceTimersByTime(1000); });

const renderAsAhmed = () => {
  const seed = buildSeed(0);
  return renderWithStore(<Addresses />, {
    route: ROUTES.accountAddresses,
    preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed" } },
  });
};
type Rendered = ReturnType<typeof renderAsAhmed>;

const card = (label: string) =>
  within(screen.getByRole("heading", { name: label, level: 3 }).closest("li")!);
const ahmed = ({ store }: Rendered) =>
  store.getState().accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;

it("lists the cards with Edit as easy to reach as Add", () => {
  renderAsAhmed();
  expect(screen.getByRole("heading", { name: "Your addresses", level: 2 })).toBeInTheDocument();
  expect(document.title).toBe("Your addresses · A-Store");
  const cards = within(screen.getByRole("list", { name: "Saved addresses" })).getAllByRole("listitem");
  expect(cards).toHaveLength(2);
  cards.forEach((item) => expect(within(item).getByRole("button", { name: "Edit" })).toBeVisible());
  expect(screen.getAllByRole("button", { name: "Add an address" })).toHaveLength(1);
  expect(card("Home").getByText("14 Nile Street")).toBeInTheDocument();
  expect(card("Home").getByText("Cairo 11511")).toBeInTheDocument();
});

it("marks the default and offers Make default only on the others", () => {
  renderAsAhmed();
  expect(card("Home").getByText("Default")).toBeInTheDocument();
  expect(card("Home").queryByRole("button", { name: "Make default" })).toBeNull();
  expect(card("Work").queryByText("Default")).toBeNull();
  expect(card("Work").getByRole("button", { name: "Make default" })).toBeInTheDocument();
});

it("edits an address", async () => {
  const user = setupUser();
  const rendered = renderAsAhmed();
  await user.click(card("Work").getByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog", { name: "Edit address" }));
  const city = await dialog.findByRole("textbox", { name: "City" });
  expect(city).toHaveValue("Giza");
  await user.clear(city);
  await user.type(city, "Cairo");
  await user.click(dialog.getByRole("button", { name: "Save address" }));
  await waitFor(() => expect(rendered.store.getState().notification.message).toBe("Address saved"));
  expect(ahmed(rendered).addresses.find(({ label }) => label === "Work")).toMatchObject({ city: "Cairo", isDefault: false });
  finishTransitions();
  expect(card("Work").getByText("Cairo 12577")).toBeInTheDocument();
});

it("adds an address as the new default", async () => {
  const user = setupUser();
  const rendered = renderAsAhmed();
  await user.click(screen.getByRole("button", { name: "Add an address" }));
  const dialog = within(screen.getByRole("dialog", { name: "Add an address" }));
  await fill(user, await dialog.findByRole("textbox", { name: "Label (Home, Work)" }), "Gym");
  await fill(user, dialog.getByRole("textbox", { name: "Full name" }), "Ahmed Hassan");
  await fill(user, dialog.getByRole("textbox", { name: "Address line 1" }), "3 Club Road");
  await fill(user, dialog.getByRole("textbox", { name: "City" }), "Giza");
  await fill(user, dialog.getByRole("textbox", { name: "ZIP code" }), "12511");
  await fill(user, dialog.getByRole("textbox", { name: "Phone" }), "+20 100 000 0003");
  await user.click(dialog.getByRole("checkbox", { name: "Make this my default address" }));
  await user.click(dialog.getByRole("button", { name: "Add address" }));
  await waitFor(() => expect(rendered.store.getState().notification.message).toBe("Address saved"));
  const defaults = ahmed(rendered).addresses.filter(({ isDefault }) => isDefault);
  expect(defaults).toHaveLength(1);
  expect(defaults[0]).toMatchObject({ label: "Gym", line1: "3 Club Road" });
  finishTransitions();
  expect(screen.getByRole("heading", { name: "Gym", level: 3 })).toBeInTheDocument();
  expect(card("Gym").getByText("Default")).toBeInTheDocument();
});

it("removes the default after confirming, and the next one becomes default", async () => {
  const user = setupUser();
  const rendered = renderAsAhmed();
  await user.click(card("Home").getByRole("button", { name: "Remove" }));
  const dialog = within(screen.getByRole("dialog", { name: "Remove this address?" }));
  expect(dialog.getByText("Home: 14 Nile Street. Past orders keep their own copy.")).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Keep it" })).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Remove" }));
  finishTransitions();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(rendered.store.getState().notification.message).toBe("Address removed");
  expect(ahmed(rendered).addresses.map(({ label }) => label)).toEqual(["Work"]);
  expect(card("Work").getByText("Default")).toBeInTheDocument();
  expect(card("Work").queryByRole("button", { name: "Make default" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Your addresses", level: 2 })).toHaveFocus();
});

it("Make default moves the default", async () => {
  const user = setupUser();
  const rendered = renderAsAhmed();
  await user.click(card("Work").getByRole("button", { name: "Make default" }));
  expect(card("Work").getByText("Default")).toBeInTheDocument();
  expect(card("Home").queryByText("Default")).toBeNull();
  expect(ahmed(rendered).addresses.filter(({ isDefault }) => isDefault).map(({ label }) => label)).toEqual(["Work"]);
  expect(rendered.store.getState().notification.message).toBe("Default address updated");
});

it("shows an empty state with no addresses", () => {
  const seed = buildSeed(0);
  seed.accounts = seed.accounts.map((account) =>
    account.id === "acc-ahmed" && account.role === "buyer" ? { ...account, addresses: [] } : account,
  );
  renderWithStore(<Addresses />, {
    route: ROUTES.accountAddresses,
    preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed" } },
  });
  expect(screen.getByRole("heading", { name: "No saved addresses" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add an address" })).toBeInTheDocument();
});
