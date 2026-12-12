import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import type { RootState } from "../../../../app/store";
import { ROUTES } from "../../../../constant/routes";
import { fill } from "../../../../test/fill";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { liveOrder, sellerState } from "../../../../test/sellerState";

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

// -------- options and variants --------
const STRAP = "item-tt-leather-watch-strap-20-mm";
const optionNames = () => screen.getAllByRole("textbox", { name: "Option name" });
const optionValues = () => screen.getAllByRole("textbox", { name: "Values, separated by commas" });
const rowLabels = () =>
  within(screen.getByRole("list", { name: "Variants" }))
    .getAllByRole("listitem")
    .map((row) => row.querySelector(".row-label")?.textContent);
// adds an option and fills it in, leaving the values field (rows follow on blur)
const addOption = async (user: ReturnType<typeof setupUser>, name: string, values: string) => {
  await user.click(screen.getByRole("button", { name: "Add option" }));
  const index = optionNames().length - 1;
  if (name) await fill(user, optionNames()[index], name);
  await user.click(optionValues()[index]);
  if (values) await user.paste(values);
  await user.tab();
};
const stored = (store: { getState: () => RootState }, id: string) =>
  store.getState().items.find((item) => item.id === id);

it("add options builds variant rows", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  expect(screen.getByRole("textbox", { name: "Price" })).toBeInTheDocument();
  await addOption(user, "Size", "S, M, L");
  await addOption(user, "Colour", "Red, Blue");
  expect(rowLabels()).toEqual(["S / Red", "S / Blue", "M / Red", "M / Blue", "L / Red", "L / Blue"]);
  expect(screen.queryByRole("textbox", { name: "Price" })).toBeNull();
  expect(screen.queryByRole("spinbutton", { name: "Stock" })).toBeNull();
  expect(screen.getByText("Price and stock are set per variant below.")).toBeInTheDocument();
  expect(screen.getByRole("spinbutton", { name: "Stock, M / Blue" })).toHaveValue("0");
  // numbered on past the S, M and L rows the second option replaced
  expect(screen.getByRole("textbox", { name: "SKU, S / Red" })).toHaveValue("T-009-4");
});

it("up to 3 options", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  const add = screen.getByRole("button", { name: "Add option" });
  await user.click(add);
  await user.click(add);
  expect(screen.queryByText("Up to 3 options")).toBeNull();
  await user.click(add);
  expect(optionNames()).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Add option" })).toBeDisabled();
  expect(screen.getByText("Up to 3 options")).toBeInTheDocument();
});

it("too many variants", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  const before = store.getState().items.length;
  await fill(user, screen.getByRole("textbox", { name: "Name" }), "Big shirt");
  await fill(user, screen.getByRole("textbox", { name: "Description" }), "Too many sizes for the test.");
  await addOption(user, "Size", "1, 2, 3, 4, 5, 6");
  await addOption(user, "Colour", "a, b, c, d, e, f");
  expect(screen.getByText("That makes 36 variants. Keep it to 30 or fewer.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProductNew));
  expect(store.getState().items).toHaveLength(before);
  // the message is the first error: focus goes to it
  await waitFor(() => expect(screen.getByText("That makes 36 variants. Keep it to 30 or fewer.")).toHaveFocus());
});

it("option rules", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  // no name, no values
  await user.click(screen.getByRole("button", { name: "Add option" }));
  // each Remove says which option it takes, by number until it has a name
  expect(screen.getByRole("button", { name: "Remove option 1" })).toBeInTheDocument();
  await user.click(optionNames()[0]);
  await user.tab();
  expect(await screen.findByText("Name the option")).toBeInTheDocument();
  await user.tab();
  expect(await screen.findByText("Add at least one value")).toBeInTheDocument();
  // the same name twice, any case
  await fill(user, optionNames()[0], "Size");
  await fill(user, optionValues()[0], "S, M");
  await user.tab();
  await addOption(user, "size", "L");
  expect(await screen.findByText("Each option needs its own name")).toBeInTheDocument();
  // a value too long
  await fill(user, optionValues()[1], ", 123456789012345678901");
  await user.tab();
  expect(await screen.findByText("Values can be 20 characters at most")).toBeInTheDocument();
});

it("variant row rules", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProduct(STRAP));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  const price = screen.getByRole("textbox", { name: "Price, Black" });
  await user.clear(price);
  await fill(user, price, "0");
  const stock = screen.getByRole("spinbutton", { name: "Stock, Brown" });
  await user.clear(stock);
  await fill(user, stock, "2.5");
  for (const label of ["Black", "Tan"]) {
    const sku = screen.getByRole("textbox", { name: `SKU, ${label}` });
    await user.clear(sku);
    await fill(user, sku, "T-009-1");
  }
  await user.tab();
  expect(await screen.findByText("The price must be more than $0")).toBeInTheDocument();
  expect(screen.getByText("Enter a whole number")).toBeInTheDocument();
  expect(screen.getByText("Each variant needs its own SKU")).toBeInTheDocument();
});

it("a new product needs stock on at least one variant", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  const before = store.getState().items.length;
  await fill(user, screen.getByRole("textbox", { name: "Name" }), "Plain shirt");
  await fill(user, screen.getByRole("textbox", { name: "Description" }), "A shirt for the test.");
  await addOption(user, "Size", "S, M");
  for (const label of ["S", "M"]) await fill(user, screen.getByRole("textbox", { name: `Price, ${label}` }), "10");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Add stock to at least one variant")).toBeInTheDocument();
  expect(store.getState().items).toHaveLength(before);
  // no field is in error: focus goes to the message
  await waitFor(() => expect(screen.getByText("Add stock to at least one variant")).toHaveFocus());
});

it("editing keeps rows by values", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct(STRAP));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  expect(optionValues()[0]).toHaveValue("Black, Brown, Tan");
  await user.clear(optionValues()[0]);
  await fill(user, optionValues()[0], "Black, Brown, Tan, Green");
  await user.tab();
  expect(rowLabels()).toEqual(["Black", "Brown", "Tan", "Green"]);
  expect(screen.getByRole("spinbutton", { name: "Stock, Black" })).toHaveValue("18");
  expect(screen.getByRole("spinbutton", { name: "Stock, Brown" })).toHaveValue("14");
  expect(screen.getByRole("spinbutton", { name: "Stock, Tan" })).toHaveValue("8");
  expect(screen.getByRole("textbox", { name: "Price, Green" })).toHaveValue("19");
  expect(screen.getByRole("spinbutton", { name: "Stock, Green" })).toHaveValue("0");
  expect(screen.getByRole("textbox", { name: "SKU, Green" })).toHaveValue("T-007-4");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  const strap = stored(store, STRAP)!;
  expect(strap.variants).toHaveLength(4);
  expect(strap.variants![3]).toMatchObject({ id: `${STRAP}-v4`, values: ["Green"], price: 19, stockNum: 0 });
  expect(strap.stockNum).toBe(40);
});

it("a dropped value's id isn't reused by a new one", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct(STRAP));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.clear(optionValues()[0]);
  await fill(user, optionValues()[0], "Black, Brown");
  await user.tab();
  await user.clear(optionValues()[0]);
  await fill(user, optionValues()[0], "Black, Brown, Green");
  await user.tab();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, STRAP)!.variants!.map(({ id }) => id)).toEqual([`${STRAP}-v1`, `${STRAP}-v2`, `${STRAP}-v4`]);
});

it("removing the last option goes back to one price and stock", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct(STRAP));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  expect(screen.queryByRole("textbox", { name: "Price" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Remove option Colour" }));
  expect(screen.getByRole("textbox", { name: "Price" })).toHaveValue("19");
  expect(screen.getByRole("spinbutton", { name: "Stock" })).toHaveValue("40");
  expect(screen.queryByRole("list", { name: "Variants" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  const strap = stored(store, STRAP)!;
  expect(strap).not.toHaveProperty("options");
  expect(strap).not.toHaveProperty("variants");
  expect(strap.stockNum).toBe(40);
});

it("a new product's variant ids use its own id", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProductNew);
  await screen.findByRole("heading", { name: "Add product", level: 2 });
  await fill(user, screen.getByRole("textbox", { name: "Name" }), "Sized shirt");
  await fill(user, screen.getByRole("textbox", { name: "Description" }), "A shirt in two sizes.");
  await addOption(user, "Size", "S, M");
  for (const label of ["S", "M"]) {
    await fill(user, screen.getByRole("textbox", { name: `Price, ${label}` }), label === "S" ? "10" : "12");
    const stock = screen.getByRole("spinbutton", { name: `Stock, ${label}` });
    await user.clear(stock);
    await fill(user, stock, "2");
  }
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  const saved = store.getState().items.find(({ name }) => name === "Sized shirt")!;
  expect(saved.variants!.map(({ id }) => id)).toEqual([`${saved.id}-v1`, `${saved.id}-v2`]);
  expect(saved.variants!.map(({ sku }) => sku)).toEqual(["T-009-1", "T-009-2"]);
  expect(saved).toMatchObject({ price: 10, stockNum: 4, options: [{ name: "Size", values: ["S", "M"] }] });
});

const KIDS_WATCH = "item-tt-kids-digital-watch";
it("Enter in an option field shows the new rows without saving, and a real submit still works", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct(KIDS_WATCH));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.click(screen.getByRole("button", { name: "Add option" }));
  await fill(user, optionNames()[0], "Size");
  await user.click(optionValues()[0]);
  await user.paste("S, M");
  await user.keyboard("{Enter}");
  await waitFor(() => expect(rowLabels()).toEqual(["S", "M"]));
  expect(stored(store, KIDS_WATCH)).not.toHaveProperty("options");
  expect(location()).toBe(ROUTES.sellerProduct(KIDS_WATCH));
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, KIDS_WATCH)!.variants).toHaveLength(2);
});

it("adding and removing an option keeps a plain product's price and stock", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProduct("item-tt-smart-watch"));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await addOption(user, "Size", "S");
  expect(rowLabels()).toEqual(["S"]);
  await user.click(screen.getByRole("button", { name: "Remove option Size" }));
  expect(screen.getByRole("textbox", { name: "Price" })).toHaveValue("129");
  expect(screen.getByRole("spinbutton", { name: "Stock" })).toHaveValue("2");
});

// -------- ids an order still holds --------
// Mona's store with a placed order for the strap's Tan (-v3)
const withTanOrder = (): Partial<RootState> => {
  const state = sellerState("acc-mona", Date.now());
  const order = liveOrder(Date.now(), [
    {
      lines: [{ itemId: STRAP, variantId: `${STRAP}-v3`, variantLabel: "Tan", name: "Leather watch strap, 20 mm", price: 19, quantity: 1 }],
    },
  ]);
  return { ...state, orders: [...(state.orders ?? []), order] };
};
const saveAndReopen = async (user: ReturnType<typeof setupUser>) => {
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  await user.click(await screen.findByRole("link", { name: "Leather watch strap, 20 mm" }));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
};

it("a variant id an order still holds isn't handed out again after a save", async () => {
  const user = setupUser();
  const { store } = renderWithStore(app, { preloadedState: withTanOrder(), route: ROUTES.sellerProduct(STRAP) });
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.clear(optionValues()[0]);
  await fill(user, optionValues()[0], "Black, Brown");
  await user.tab();
  await saveAndReopen(user);
  expect(stored(store, STRAP)!.variants!.map(({ id }) => id)).toEqual([`${STRAP}-v1`, `${STRAP}-v2`]);
  await user.clear(optionValues()[0]);
  await fill(user, optionValues()[0], "Black, Brown, Green");
  await user.tab();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, STRAP)!.variants!.map(({ id }) => id)).toEqual([`${STRAP}-v1`, `${STRAP}-v2`, `${STRAP}-v4`]);
});

it("options added again after going plain number past the ids orders hold", async () => {
  const user = setupUser();
  const { store } = renderWithStore(app, { preloadedState: withTanOrder(), route: ROUTES.sellerProduct(STRAP) });
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.click(screen.getByRole("button", { name: "Remove option Colour" }));
  await saveAndReopen(user);
  expect(stored(store, STRAP)).not.toHaveProperty("variants");
  await addOption(user, "Colour", "Black, Green");
  for (const label of ["Black", "Green"]) {
    const stock = screen.getByRole("spinbutton", { name: `Stock, ${label}` });
    await user.clear(stock);
    await fill(user, stock, "5");
  }
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, STRAP)!.variants!.map(({ id }) => id)).toEqual([`${STRAP}-v4`, `${STRAP}-v5`]);
});

// -------- deals --------
const WATCH = "item-tt-field-watch-38-mm";
const TOTE = "item-cc-canvas-tote";

it("was price must beat the price", async () => {
  const user = setupUser();
  renderAt(ROUTES.sellerProduct(WATCH));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  const was = screen.getByRole("textbox", { name: "Was price (optional)" });
  expect(was).toHaveValue("119");
  expect(screen.getByText("Shows the old price struck through. Leave it empty when the product isn't on sale.")).toBeInTheDocument();
  await user.clear(was);
  await fill(user, was, "90");
  await user.tab();
  expect(await screen.findByText("The was price must be more than the price")).toBeInTheDocument();
  await user.clear(was);
  await fill(user, was, "119.999");
  await user.tab();
  expect(await screen.findByText("At most 2 decimals")).toBeInTheDocument();
});

it("empty was price removes the sale", async () => {
  const user = setupUser();
  const { store } = renderAt(ROUTES.sellerProduct(WATCH));
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  await user.clear(screen.getByRole("textbox", { name: "Was price (optional)" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, WATCH)).not.toHaveProperty("compareAtPrice");
});

it("variant item was price", async () => {
  const user = setupUser();
  const { store } = renderWithStore(app, { preloadedState: sellerState("acc-karim", Date.now()), route: ROUTES.sellerProduct(TOTE) });
  await screen.findByRole("heading", { name: "Edit product", level: 2 });
  const was = screen.getByRole("textbox", { name: "Was price (optional)" });
  await user.clear(was);
  await fill(user, was, "35");
  await user.tab();
  expect(await screen.findByText("The was price must be more than every variant's price")).toBeInTheDocument();
  await user.clear(was);
  await fill(user, was, "39");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(location()).toBe(ROUTES.sellerProducts));
  expect(stored(store, TOTE)?.compareAtPrice).toBe(39);
});
