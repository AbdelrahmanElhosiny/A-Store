import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import type { RootState } from "../../../../app/store";
import { ROUTES } from "../../../../constant/routes";
import { fill } from "../../../../test/fill";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { sellerState } from "../../../../test/sellerState";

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

const renderAt = (route: string) =>
  renderWithStore(app, { preloadedState: sellerState("acc-mona", Date.now()), route });
const location = () => screen.getByTestId("location").textContent;
const toast = (store: { getState: () => RootState }) => store.getState().notification.message;

it("another store's product is a 404", async () => {
  renderAt(ROUTES.sellerProduct("item-cc-city-backpack"));
  expect(await screen.findByRole("heading", { name: "Page not found", level: 2 })).toBeInTheDocument();
  expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
});

it("new product defaults", async () => {
  renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  await waitFor(() => expect(document.title).toBe("Add product · A-Store"));
  expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Watches");
  expect(screen.getByRole("textbox", { name: "SKU" })).toHaveValue("T-009");
  expect(screen.getByRole("radio", { name: "Active" })).toBeChecked();
  // a new product can't start archived
  expect(screen.queryByRole("radio", { name: "Archived" })).toBeNull();
});

const fillNew = async (user: ReturnType<typeof setupUser>, name: string) => {
  await fill(user, screen.getByRole("textbox", { name: "Name" }), name);
  await fill(user, screen.getByRole("textbox", { name: "Description" }), "A new watch for the test.");
  await fill(user, screen.getByRole("textbox", { name: "Price" }), "45.50");
  await fill(user, screen.getByRole("spinbutton", { name: "Stock" }), "3");
};

it("duplicate SKU", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  const watch = store.getState().items.find(({ id }) => id === "item-tt-smart-watch")!;
  const sku = screen.getByRole("textbox", { name: "SKU" });
  await user.clear(sku);
  await fill(user, sku, watch.sku.toLowerCase());
  await user.tab();
  expect(await screen.findByText("That SKU is already used by Smart watch")).toBeInTheDocument();
});

it("save a draft", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  await fillNew(user, "Draft watch");
  await user.click(screen.getByRole("radio", { name: "Draft" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(store.getState().items.find(({ name }) => name === "Draft watch")).toMatchObject({
    status: "draft",
    sku: "T-009",
    category: "watches",
    storeId: "store-tick-tock",
    price: 45.5,
    stockNum: 3,
  });
  expect(toast(store)).toBe("Draft watch saved as a draft");
});

it("save an active product", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  await fillNew(user, "Shop watch");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  const saved = store.getState().items.find(({ name }) => name === "Shop watch")!;
  expect(saved).toMatchObject({ status: "active", sku: "T-009", category: "watches", storeId: "store-tick-tock" });
  expect(toast(store)).toBe("Shop watch is now in the shop");
  // back on the table, with a row for it
  expect(await screen.findByRole("link", { name: "Shop watch" })).toHaveAttribute("href", ROUTES.sellerProduct(saved.id));
});

it("edits a product, keeping what the form doesn't show", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct("item-tt-smart-watch"));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Smart watch");
  expect(screen.getByRole("radio", { name: "Archived" })).toBeInTheDocument();
  const price = screen.getByRole("textbox", { name: "Price" });
  await user.clear(price);
  await fill(user, price, "119");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  const watch = store.getState().items.find(({ id }) => id === "item-tt-smart-watch")!;
  expect(watch).toMatchObject({ price: 119, sku: "T-001", status: "active", storeId: "store-tick-tock" });
  expect(toast(store)).toBe("Smart watch saved");
});

it("Duplicate", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct("item-tt-smart-watch"));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.click(screen.getByRole("button", { name: "Duplicate" }));
  const copy = store.getState().items.find(({ name }) => name === "Smart watch (copy)")!;
  expect(copy).toMatchObject({ status: "draft", sku: "T-009", storeId: "store-tick-tock" });
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProduct(copy.id)));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Smart watch (copy)"));
  expect(screen.getByRole("radio", { name: "Draft" })).toBeChecked();
  expect(within(screen.getByRole("main")).getByRole("textbox", { name: "SKU" })).toHaveValue("T-009");
  expect(toast(store)).toBe("Copy saved as a draft");
});

it("saving goes back to the filtered list it came from", async () => {
  const user = setupUser();
  renderAt(`${ROUTES.sellerProducts}?stock=low`);
  await user.click(await screen.findByRole("link", { name: "Smart watch" }));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  const price = screen.getByRole("textbox", { name: "Price" });
  await user.clear(price);
  await fill(user, price, "119");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(`${ROUTES.sellerProducts}?stock=low`));
  expect(await screen.findByRole("link", { name: "Smart watch" })).toBeInTheDocument();

  // Add product from the same list comes back to it too
  await user.click(screen.getAllByRole("link", { name: "Add product" })[0]);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  await fillNew(user, "Low watch");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(`${ROUTES.sellerProducts}?stock=low`));
});
