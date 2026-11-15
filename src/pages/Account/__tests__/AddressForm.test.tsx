import { afterEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddressForm from "../AddressForm";
import { renderWithStore } from "../../../test/renderWithStore";
import { fill } from "../../../test/fill";

afterEach(cleanup);

const renderForm = () => {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  renderWithStore(
    <AddressForm submitLabel="Save address" onSubmit={onSubmit} onCancel={onCancel} />,
  );
  return { onSubmit, onCancel };
};

it("an empty submit shows the six required messages", async () => {
  const user = userEvent.setup();
  const { onSubmit } = renderForm();
  await user.click(screen.getByRole("button", { name: "Save address" }));
  for (const message of [
    "Enter a label",
    "Enter the full name",
    "Enter a delivery address",
    "Enter a city",
    "Enter a ZIP code",
    "Enter a phone number",
  ])
    expect(await screen.findByText(message)).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

it("a short phone needs 7 digits", async () => {
  const user = userEvent.setup();
  renderForm();
  await user.type(screen.getByRole("textbox", { name: "Phone" }), "12345");
  await user.click(screen.getByRole("button", { name: "Save address" }));
  expect(await screen.findByText("At least 7 digits")).toBeInTheDocument();
});

it("a ZIP code of symbols isn't valid", async () => {
  const user = userEvent.setup();
  renderForm();
  await user.type(screen.getByRole("textbox", { name: "ZIP code" }), "!!");
  await user.click(screen.getByRole("button", { name: "Save address" }));
  expect(await screen.findByText("Enter a valid ZIP code")).toBeInTheDocument();
});

it("hands over trimmed values, and Cancel cancels", async () => {
  const user = userEvent.setup();
  const { onSubmit, onCancel } = renderForm();
  expect(screen.queryByRole("checkbox")).toBeNull();
  await fill(user, screen.getByRole("textbox", { name: "Label (Home, Work)" }), " Gym ");
  await fill(user, screen.getByRole("textbox", { name: "Full name" }), "Sara Ali");
  await fill(user, screen.getByRole("textbox", { name: "Address line 1" }), "3 Club Road ");
  await fill(user, screen.getByRole("textbox", { name: "City" }), "Giza");
  await fill(user, screen.getByRole("textbox", { name: "ZIP code" }), "12511");
  await fill(user, screen.getByRole("textbox", { name: "Phone" }), "0100 000 0003");
  await user.click(screen.getByRole("button", { name: "Save address" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  expect(onSubmit).toHaveBeenCalledWith(
    { label: "Gym", name: "Sara Ali", line1: "3 Club Road", line2: "", city: "Giza", zipCode: "12511", phoneNum: "0100 000 0003" },
    false,
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalledOnce();
});

it("a failed submit focuses the first field in error", async () => {
  const user = userEvent.setup();
  renderForm();
  // the first field is fine: focus skips it
  await fill(user, screen.getByRole("textbox", { name: "Label (Home, Work)" }), "Gym");
  await user.click(screen.getByRole("button", { name: "Save address" }));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Full name" })).toHaveFocus());
});
