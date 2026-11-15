import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../routes/Index";
import type { RootState } from "../../../app/store";
import { ROUTES } from "../../../constant/routes";
import { fill } from "../../../test/fill";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { sellerState } from "../../../test/sellerState";
import { color } from "../../../styles/tokens";
import { LOGO_COLORS } from "../storeSettingsSchema";

const app = <><RouterIndex /><LocationProbe /></>;

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const renderSettings = async (state: Partial<RootState> = sellerState("acc-mona", Date.now())) => {
  const rendered = renderWithStore(app, {
    preloadedState: state,
    route: ROUTES.sellerStore,
  });
  await screen.findByRole("heading", { name: "Store settings", level: 2 });
  return rendered;
};
const tickTock = (store: { getState: () => RootState }) =>
  store.getState().stores.find(({ id }) => id === "store-tick-tock")!;
const save = (user: ReturnType<typeof setupUser>) => user.click(screen.getByRole("button", { name: "Save" }));

it("LOGO_COLORS: the seed's colours, then red", () => {
  expect(LOGO_COLORS).toEqual([color.yellow, color.green, color.buy, color.orange, color.red]);
});

it("saves the low-stock threshold", async () => {
  const user = setupUser();
  const { store } = await renderSettings();
  await waitFor(() => expect(document.title).toBe("Store settings · A-Store"));
  const threshold = screen.getByRole("textbox", { name: "Low stock at" });
  expect(threshold).toHaveValue("3");
  await user.clear(threshold);
  await fill(user, threshold, "5");
  await save(user);
  await waitFor(() => expect(tickTock(store).lowStockAt).toBe(5));
  expect(store.getState().notification.message).toBe("Store settings saved");
  // Save turns off once the form is clean: focus moves to the heading
  await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeDisabled());
  await waitFor(() => expect(screen.getByRole("heading", { name: "Store settings", level: 2 })).toHaveFocus());
});

it("a store name another store has is taken; its own name saves", async () => {
  const user = setupUser();
  const { store } = await renderSettings();
  const name = screen.getByRole("textbox", { name: "Store name" });
  await user.clear(name);
  await fill(user, name, "carry co");
  await save(user);
  expect(await screen.findByText("That store name is taken")).toBeInTheDocument();
  expect(tickTock(store).name).toBe("Tick & Tock");

  await user.clear(name);
  await fill(user, name, "Tick & Tock");
  const tagline = screen.getByRole("textbox", { name: "Tagline" });
  await user.clear(tagline);
  await fill(user, tagline, "Time, well kept.");
  await save(user);
  await waitFor(() => expect(tickTock(store).tagline).toBe("Time, well kept."));
  expect(tickTock(store)).toMatchObject({ name: "Tick & Tock", slug: "tick-tock" });
});

it("a name another store took by renaming is taken too", async () => {
  const user = setupUser();
  const state = sellerState("acc-mona", Date.now());
  // Carry Co. is now Bag Barn; its address stays carry-co
  const stores = state.stores!.map((other) =>
    other.id === "store-carry-co" ? { ...other, name: "Bag Barn" } : other,
  );
  const { store } = await renderSettings({ ...state, stores });
  const name = screen.getByRole("textbox", { name: "Store name" });
  await user.clear(name);
  await fill(user, name, "Bag Barn");
  await save(user);
  expect(await screen.findByText("That store name is taken")).toBeInTheDocument();
  expect(tickTock(store).name).toBe("Tick & Tock");
});

it("switches Auto-ship off", async () => {
  const user = setupUser();
  const { store } = await renderSettings();
  const autoShip = screen.getByRole("checkbox", { name: "Auto-ship (demo)" });
  expect(autoShip).toBeChecked();
  expect(
    screen.getByText(
      "Moves new orders to Packed, then Shipped, every 20 seconds while you're signed out of this store. Seeded orders never move.",
    ),
  ).toBeInTheDocument();
  await user.click(autoShip);
  await save(user);
  await waitFor(() => expect(tickTock(store).autoShip).toBe(false));
});

it("the logo letter is one letter or digit, saved upper-case", async () => {
  const user = setupUser();
  const { store } = await renderSettings();
  const letter = screen.getByRole("textbox", { name: "Logo letter" });
  await user.clear(letter);
  await user.type(letter, "tt");
  await save(user);
  expect(await screen.findByText("One letter or digit")).toBeInTheDocument();
  await user.clear(letter);
  await user.type(letter, "k");
  await user.click(screen.getByRole("radio", { name: "Red" }));
  await save(user);
  await waitFor(() => expect(tickTock(store).logoLetter).toBe("K"));
  expect(tickTock(store).logoColor).toBe(color.red);
});

const carryCo = (store: { getState: () => RootState }) =>
  store.getState().stores.find(({ id }) => id === "store-carry-co")!;

it("fees save", async () => {
  const user = setupUser();
  const { store } = await renderSettings(sellerState("acc-karim", Date.now()));
  const fee = screen.getByRole("textbox", { name: "Delivery fee" });
  const over = screen.getByRole("textbox", { name: "Free delivery over (optional)" });
  expect(fee).toHaveValue("5");
  expect(over).toHaveValue("50");
  expect(screen.getByText("Leave empty to always charge the fee.")).toBeInTheDocument();
  await user.clear(fee);
  await fill(user, fee, "4.5");
  await user.clear(over);
  await save(user);
  await waitFor(() => expect(carryCo(store)).toMatchObject({ deliveryFee: 4.5, freeDeliveryOver: null }));
});

it("fee rules", async () => {
  const user = setupUser();
  await renderSettings(sellerState("acc-karim", Date.now()));
  const fee = screen.getByRole("textbox", { name: "Delivery fee" });
  const over = screen.getByRole("textbox", { name: "Free delivery over (optional)" });
  await user.clear(fee);
  await fill(user, fee, "-1");
  await save(user);
  expect(await screen.findByText("Can't be below 0")).toBeInTheDocument();
  await user.clear(fee);
  await save(user);
  expect(await screen.findByText("Enter a delivery fee (0 for free)")).toBeInTheDocument();
  await fill(user, fee, "5");
  await user.clear(over);
  await fill(user, over, "0");
  await save(user);
  expect(await screen.findByText("Must be more than $0")).toBeInTheDocument();
});
