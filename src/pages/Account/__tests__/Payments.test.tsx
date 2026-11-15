import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Payments from "../Payments";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { formatExpiry } from "../../../features/cardUtils";
import { BuyerAccount, PaymentMethod } from "../../../features/types";

// fake timers: closing dialogs animate out without real waits
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const finishTransitions = () => act(() => { vi.advanceTimersByTime(1000); });

const EXPIRED: PaymentMethod = {
  id: "pm-nour-0005", kind: "card", brand: "amex", last4: "0005", expMonth: 1, expYear: 2020, holder: "Nour Adel", isDefault: false,
};

// the seed's cards expire months from now, so none is expired on the page
const renderAsNour = (extra: PaymentMethod[] = []) => {
  const seed = buildSeed(Date.now());
  const accounts = seed.accounts.map((account) =>
    account.id === "acc-nour" && account.role === "buyer"
      ? { ...account, paymentMethods: [...account.paymentMethods, ...extra] }
      : account);
  return renderWithStore(<Payments />, {
    route: ROUTES.accountPayments,
    preloadedState: { ...seed, accounts, session: { ...seed.session, buyerId: "acc-nour" } },
  });
};
type Rendered = ReturnType<typeof renderAsNour>;

const nour = ({ store }: Rendered) =>
  store.getState().accounts.find(({ id }) => id === "acc-nour") as BuyerAccount;
const card = (rendered: Rendered, last4: string) => nour(rendered).paymentMethods.find((m) => m.last4 === last4)!;
const row = (text: string | RegExp) => within(screen.getByText(text).closest("li")!);

it("shows each card with its expiry, and the default", () => {
  const rendered = renderAsNour();
  expect(screen.getByRole("heading", { name: "Payment methods", level: 2 })).toBeInTheDocument();
  expect(document.title).toBe("Payment methods · A-Store");
  const visa = card(rendered, "4242");
  const label = `Visa ending 4242, expires ${formatExpiry(visa.expMonth!, visa.expYear!)}`;
  expect(row(label).getByText("Default")).toBeInTheDocument();
  expect(row(label).getByText("Nour Adel")).toBeInTheDocument();
  expect(row(label).queryByRole("button", { name: "Make default" })).toBeNull();
});

it("puts cash on delivery first, with nothing to rename or remove", () => {
  renderAsNour();
  const rows = within(screen.getByRole("list", { name: "Saved payment methods" })).getAllByRole("listitem");
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent("Cash on delivery");
  const cod = row("Cash on delivery");
  expect(cod.getByText("Pay when it arrives")).toBeInTheDocument();
  expect(cod.queryByRole("button", { name: "Remove" })).toBeNull();
  expect(cod.queryByRole("button", { name: "Rename" })).toBeNull();
  expect(cod.getByRole("button", { name: "Make default" })).toBeInTheDocument();
});

it("shows the nickname above the card", () => {
  renderAsNour();
  const nickname = screen.getByText("Work card");
  const label = screen.getByText(/^Mastercard ending 4444, expires/);
  expect(nickname.closest("li")).toBe(label.closest("li"));
  expect(nickname.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("marks an expired card and won't make it the default", () => {
  renderAsNour([EXPIRED]);
  const expired = row("American Express ending 0005, expires 01/20");
  expect(expired.getByText("Expired")).toBeInTheDocument();
  expect(expired.queryByRole("button", { name: "Make default" })).toBeNull();
  expect(expired.getByRole("button", { name: "Remove" })).toBeInTheDocument();
  expect(row(/^Mastercard ending 4444/).queryByText("Expired")).toBeNull();
});

it("makes another card the default", async () => {
  const user = setupUser();
  const rendered = renderAsNour();
  await user.click(row(/^Mastercard ending 4444/).getByRole("button", { name: "Make default" }));
  expect(card(rendered, "4444").isDefault).toBe(true);
  expect(card(rendered, "4242").isDefault).toBe(false);
  expect(row(/^Mastercard ending 4444/).getByText("Default")).toBeInTheDocument();
});

it("renames a card", async () => {
  const user = setupUser();
  const rendered = renderAsNour();
  await user.click(row(/^Visa ending 4242/).getByRole("button", { name: "Rename" }));
  const dialog = within(screen.getByRole("dialog", { name: "Rename card" }));
  await user.type(await dialog.findByRole("textbox", { name: "Nickname" }), "Travel");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  expect(card(rendered, "4242").nickname).toBe("Travel");
  expect(rendered.store.getState().notification.message).toBe("Card saved");
  finishTransitions();
  expect(row("Travel").getByText(/^Visa ending 4242/)).toBeInTheDocument();
});

it("a nickname with a card number in it isn't saved", async () => {
  const user = setupUser();
  const rendered = renderAsNour();
  await user.click(row(/^Visa ending 4242/).getByRole("button", { name: "Rename" }));
  const dialog = within(screen.getByRole("dialog", { name: "Rename card" }));
  await user.type(await dialog.findByRole("textbox", { name: "Nickname" }), "4242 4242 4242 4242");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  expect(dialog.getByText("Don't put the card number here")).toBeInTheDocument();
  expect(card(rendered, "4242").nickname).toBeUndefined();
  expect(screen.getByRole("dialog", { name: "Rename card" })).toBeInTheDocument();
});

it("removes the default card and cash on delivery takes over", async () => {
  const user = setupUser();
  const rendered = renderAsNour();
  await user.click(row(/^Visa ending 4242/).getByRole("button", { name: "Remove" }));
  const dialog = within(screen.getByRole("dialog", { name: "Remove this card?" }));
  await user.click(dialog.getByRole("button", { name: "Remove" }));
  expect(nour(rendered).paymentMethods.some((m) => m.last4 === "4242")).toBe(false);
  expect(rendered.store.getState().notification.message).toBe("Card removed");
  finishTransitions();
  expect(screen.queryByText(/^Visa ending 4242/)).toBeNull();
  expect(row("Cash on delivery").getByText("Default")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("heading", { name: "Payment methods", level: 2 })).toHaveFocus());
});

it("adds a card from the dialog", async () => {
  const user = setupUser();
  const rendered = renderAsNour();
  await user.click(screen.getByRole("button", { name: "Add a card" }));
  const dialog = within(screen.getByRole("dialog", { name: "Add a card" }));
  await user.click(await dialog.findByRole("button", { name: "Use test Visa" }));
  await user.type(dialog.getByRole("textbox", { name: "Name on card" }), "Nour Adel");
  await user.type(dialog.getByRole("textbox", { name: "Expiry (MM/YY)" }), "12/39");
  await user.type(dialog.getByRole("textbox", { name: "Security code" }), "123");
  await user.click(dialog.getByRole("button", { name: "Save card" }));
  await waitFor(() => expect(rendered.store.getState().notification.message).toBe("Card saved"));
  expect(nour(rendered).paymentMethods).toHaveLength(4);
  finishTransitions();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getAllByText(/^Visa ending 4242, expires/)).toHaveLength(2);
});

it("marks Omar's declining test card", () => {
  const seed = buildSeed(Date.now());
  renderWithStore(<Payments />, {
    route: ROUTES.accountPayments,
    preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-omar" } },
  });
  const declining = row("Declines (test)");
  expect(declining.getByText(/^Visa ending 0002, expires/)).toBeInTheDocument();
  expect(declining.getByText("Always declined (test card)")).toBeInTheDocument();
  expect(row(/^Mastercard ending 4444/).queryByText("Always declined (test card)")).toBeNull();
});
