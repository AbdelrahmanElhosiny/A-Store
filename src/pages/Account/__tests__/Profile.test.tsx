import { afterEach, expect, it } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Profile from "../Profile";
import { ROUTES } from "../../../constant/routes";
import { buildSeed } from "../../../seed/buildSeed";
import { renderWithStore } from "../../../test/renderWithStore";
import { formatDay } from "../../../utils/formatWhen";

afterEach(cleanup);

const renderAsAhmed = () => {
  const seed = buildSeed(Date.now());
  const ahmed = seed.accounts.find(({ id }) => id === "acc-ahmed")!;
  const rendered = renderWithStore(<Profile />, {
    route: ROUTES.accountProfile,
    preloadedState: { ...seed, session: { ...seed.session, buyerId: "acc-ahmed" } },
  });
  return { ...rendered, createdAt: ahmed.createdAt };
};

it("shows the name and the member-since date", () => {
  const { createdAt } = renderAsAhmed();
  expect(screen.getByRole("heading", { name: "Your profile", level: 2 })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Ahmed");
  expect(screen.getByText(`Member since ${formatDay(createdAt)}`)).toBeInTheDocument();
});

it("another buyer's name is taken", async () => {
  const user = userEvent.setup();
  const { store } = renderAsAhmed();
  const name = screen.getByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.type(name, "omar");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("That name is taken, pick another")).toBeInTheDocument();
  expect(store.getState().accounts.find(({ id }) => id === "acc-ahmed")?.name).toBe("Ahmed");
});

it("saves a new name", async () => {
  const user = userEvent.setup();
  const { store } = renderAsAhmed();
  const name = screen.getByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.type(name, "Ahmed H");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(store.getState().notification.message).toBe("Profile saved"));
  expect(store.getState().accounts.find(({ id }) => id === "acc-ahmed")?.name).toBe("Ahmed H");
});

it("a failed submit focuses the name", async () => {
  const user = userEvent.setup();
  renderAsAhmed();
  const name = screen.getByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  await waitFor(() => expect(name).toHaveFocus());
});
