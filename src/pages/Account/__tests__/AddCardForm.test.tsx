import { afterEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddCardForm from "../AddCardForm";
import { STORAGE_KEY, saveState } from "../../../app/persist";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { fill } from "../../../test/fill";
import { BuyerAccount } from "../../../features/types";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const renderForm = () => {
  const onDone = vi.fn();
  const onCancel = vi.fn();
  const seed = buildSeed(0);
  const rendered = renderWithStore(<AddCardForm onDone={onDone} onCancel={onCancel} />, {
    preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-nour" } },
  });
  return { ...rendered, onDone, onCancel };
};
type Rendered = ReturnType<typeof renderForm>;

const nour = ({ store }: Rendered) =>
  store.getState().accounts.find(({ id }) => id === "acc-nour") as BuyerAccount;
const field = (name: string) => screen.getByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: "Save card" });

it("the number and CVV never reach the store", async () => {
  const user = userEvent.setup();
  const rendered = renderForm();
  await user.type(field("Card number"), "4242 4242 4242 4242");
  await user.type(field("Name on card"), "Nour Adel");
  await user.type(field("Expiry (MM/YY)"), "12/39");
  await user.type(field("Security code"), "123");
  await user.click(save());
  await waitFor(() => expect(rendered.onDone).toHaveBeenCalledTimes(1));

  const state = rendered.store.getState();
  const json = JSON.stringify(state);
  expect(json).not.toContain("4242424242424242");
  expect(json).not.toContain("4242 4242 4242 4242");
  const methods = nour(rendered).paymentMethods;
  expect(JSON.stringify(methods)).not.toMatch(/\d{13,19}/);
  methods.forEach((method) => {
    expect(method).not.toHaveProperty("number");
    expect(method).not.toHaveProperty("cvv");
    expect(method).not.toHaveProperty("cvc");
  });
  const added = methods.find(({ id }) => id === rendered.onDone.mock.calls[0][0])!;
  expect(added).toMatchObject({ kind: "card", brand: "visa", last4: "4242", expMonth: 12, expYear: 2039, holder: "Nour Adel", isDefault: false });

  expect(saveState(state)).toBe(true);
  const saved = localStorage.getItem(STORAGE_KEY) ?? "";
  expect(saved).toContain('"last4":"4242"');
  expect(saved).not.toContain("4242424242424242");

  expect(field("Card number")).toHaveValue("");
  expect(field("Security code")).toHaveValue("");
});

it("shows the brand while typing", async () => {
  const user = userEvent.setup();
  renderForm();
  await user.type(field("Card number"), "4");
  expect(screen.getByText("Visa")).toBeInTheDocument();
  await user.clear(field("Card number"));
  await user.type(field("Card number"), "37");
  expect(screen.getByText("American Express")).toBeInTheDocument();
  expect(screen.queryByText("Visa")).toBeNull();
});

it.each([
  ["Card number", "4242 4242 4242 4241", "Check the card number"],
  ["Card number", "6011 1111 1111 1117", "Use a Visa, Mastercard or American Express card"],
  ["Card number", "4242 4242 42", "Check the number of digits"],
  ["Expiry (MM/YY)", "10/20", "That card has expired"],
  ["Expiry (MM/YY)", "13/30", "Use MM/YY"],
  ["Expiry (MM/YY)", "12/99", "Check the year"],
])("%s %s says %s", async (name, text, message) => {
  const user = userEvent.setup();
  renderForm();
  await user.type(field(name), text);
  await user.click(save());
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it("an Amex needs the 4 digits on the front", async () => {
  const user = userEvent.setup();
  const { onDone } = renderForm();
  await user.type(field("Card number"), "3782 822463 10005");
  expect(field("Card number")).toHaveValue("3782 822463 10005");
  await user.type(field("Security code"), "123");
  await user.click(save());
  expect(await screen.findByText("Use the 4 digits on the front")).toBeInTheDocument();
  expect(onDone).not.toHaveBeenCalled();
});

it("an empty submit asks for every field and focuses the first", async () => {
  const user = userEvent.setup();
  const { onDone } = renderForm();
  await user.click(save());
  for (const message of [
    "Enter the card number",
    "Enter the name on the card",
    "Enter the expiry date",
    "Enter the security code",
  ])
    expect(await screen.findByText(message)).toBeInTheDocument();
  await waitFor(() => expect(field("Card number")).toHaveFocus());
  expect(onDone).not.toHaveBeenCalled();
});

it("a failed submit focuses the first field in error", async () => {
  const user = userEvent.setup();
  renderForm();
  await user.click(screen.getByRole("button", { name: "Use test Mastercard" }));
  await user.type(field("Name on card"), "N");
  await user.type(field("Expiry (MM/YY)"), "12/39");
  await user.type(field("Security code"), "123");
  await user.click(save());
  expect(await screen.findByText("Enter the name on the card")).toBeInTheDocument();
  await waitFor(() => expect(field("Name on card")).toHaveFocus());
});

it("names the test numbers and fills one in", async () => {
  const user = userEvent.setup();
  renderForm();
  expect(screen.getByText(/4242 4242 4242 4242 \(Visa\) or 5555 5555 5555 4444 \(Mastercard\)\. Never a real card\./)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Use test Visa" }));
  expect(field("Card number")).toHaveValue("4242 4242 4242 4242");
});

it("saves a nickname and can make the card the default", async () => {
  const user = userEvent.setup();
  const rendered = renderForm();
  await user.click(screen.getByRole("button", { name: "Use test Mastercard" }));
  await user.type(field("Name on card"), "Nour Adel");
  await user.type(field("Expiry (MM/YY)"), "0731");
  await user.type(field("Security code"), "321");
  await user.type(field("Nickname (optional)"), " Travel ");
  await user.click(screen.getByRole("checkbox", { name: "Make this my default payment method" }));
  await user.click(save());
  await waitFor(() => expect(rendered.onDone).toHaveBeenCalledTimes(1));
  const added = nour(rendered).paymentMethods.find(({ id }) => id === rendered.onDone.mock.calls[0][0]);
  expect(added).toMatchObject({ brand: "mastercard", last4: "4444", expMonth: 7, expYear: 2031, nickname: "Travel", isDefault: true });
  expect(nour(rendered).paymentMethods.filter(({ isDefault }) => isDefault)).toHaveLength(1);
});

it("Cancel calls onCancel", async () => {
  const user = userEvent.setup();
  const { onCancel, onDone } = renderForm();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
});

it("the name and nickname refuse a card number", async () => {
  const user = userEvent.setup();
  const rendered = renderForm();
  const before = nour(rendered).paymentMethods;
  await user.click(screen.getByRole("button", { name: "Use test Visa" }));
  await fill(user, field("Name on card"), "4242 4242 4242 4242");
  await fill(user, field("Expiry (MM/YY)"), "12/39");
  await fill(user, field("Security code"), "123");
  await fill(user, field("Nickname (optional)"), "4242424242424242");
  await user.click(save());
  expect(await screen.findAllByText("Don't put the card number here")).toHaveLength(2);
  expect(rendered.onDone).not.toHaveBeenCalled();
  expect(nour(rendered).paymentMethods).toBe(before);
});

it("the demo help text describes the number field, next to its error", async () => {
  const user = userEvent.setup();
  renderForm();
  const help = /^Demo store: use a test card such as 4242 4242 4242 4242/;
  expect(field("Card number")).toHaveAccessibleDescription(help);
  await user.click(save());
  await screen.findByText("Enter the card number");
  expect(field("Card number")).toHaveAccessibleDescription(
    expect.stringMatching(/^Enter the card number Demo store: use a test card/),
  );
});

it("the declining test card saves without its number", async () => {
  const user = userEvent.setup();
  const rendered = renderForm();
  await user.click(screen.getByRole("button", { name: "Use declining test card" }));
  expect(field("Card number")).toHaveValue("4000 0000 0000 0002");
  await user.type(field("Name on card"), "Omar Khaled");
  await user.type(field("Expiry (MM/YY)"), "12/39");
  await user.type(field("Security code"), "123");
  await user.click(save());
  await waitFor(() => expect(rendered.onDone).toHaveBeenCalledTimes(1));
  const added = nour(rendered).paymentMethods.find(({ id }) => id === rendered.onDone.mock.calls[0][0])!;
  expect(added).toMatchObject({ last4: "0002", declines: true });
  expect(Object.keys(added).sort()).toEqual(
    ["brand", "declines", "expMonth", "expYear", "holder", "id", "isDefault", "kind", "last4"],
  );
  const json = JSON.stringify(rendered.store.getState());
  expect(json).not.toContain("4000000000000002");
  expect(json).not.toContain("4000 0000 0000 0002");
});

it("help text", () => {
  renderForm();
  expect(screen.getByText("4000 0000 0000 0002 saves, but is always declined at checkout.")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Use test Visa" })).toHaveLength(1);
});
