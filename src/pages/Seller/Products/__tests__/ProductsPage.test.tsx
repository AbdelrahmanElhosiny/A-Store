import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import type { RootState } from "../../../../app/store";
import { ROUTES } from "../../../../constant/routes";
import { Item } from "../../../../features/types";
import { LocationProbe } from "../../../../test/LocationProbe";
import { renderWithStore } from "../../../../test/renderWithStore";
import { liveOrder, sellerState } from "../../../../test/sellerState";

const app = <><RouterIndex /><LocationProbe /></>;

// Fake timers (the orders tests' set): route focus frames and the toast run
// without real waits.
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

const renderProducts = async (search = "", state: Partial<RootState> = sellerState("acc-mona", Date.now())) => {
  const rendered = renderWithStore(app, { preloadedState: state, route: ROUTES.sellerProducts + search });
  await screen.findByRole("heading", { name: "Products", level: 2 });
  return rendered;
};
// the table's rows without its header row
const bodyRows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const rowOf = (name: string) => bodyRows().find((row) => within(row).queryByRole("link", { name }))!;
const selectAll = () => screen.getByRole("checkbox", { name: "Select all shown products" });
const focusIsOn = (element: () => HTMLElement) => waitFor(() => expect(document.activeElement).toBe(element()));
const toast = (store: { getState: () => RootState }) => store.getState().notification.message;
const stored = (store: { getState: () => RootState }, id: string) =>
  store.getState().items.find((item) => item.id === id);

it("lists the store's own products with their columns", async () => {
  await renderProducts();
  await waitFor(() => expect(document.title).toBe("Products · A-Store"));
  expect(bodyRows()).toHaveLength(8);
  expect(screen.queryByRole("link", { name: "City backpack" })).toBeNull();
  const header = within(screen.getByRole("table")).getAllByRole("columnheader").map((cell) => cell.textContent);
  expect(header.slice(1, -1)).toEqual(["Picture", "Name", "SKU", "Category", "Price", "Stock", "Status", "Sold"]);
  const watch = within(rowOf("Smart watch"));
  expect(watch.getByText("T-001")).toBeInTheDocument();
  expect(watch.getByText("Watches")).toBeInTheDocument();
  expect(watch.getByText("Active")).toBeInTheDocument();
  expect(watch.getByTestId("sold")).toHaveTextContent("1");
  expect(rowOf("Smart watch").querySelector("a")).toHaveAttribute("href", ROUTES.sellerProduct("item-tt-smart-watch"));
  // the page's own way to add a product (the sidebar has none)
  expect(screen.getByRole("link", { name: "Add product" })).toHaveAttribute("href", ROUTES.sellerProductNew);
});

it("filters come from the address", async () => {
  await renderProducts("?status=active&stock=low");
  expect(bodyRows()).toHaveLength(2);
  expect(screen.getByRole("combobox", { name: "Stock" })).toHaveTextContent("Low stock");
});

it("the page's search landmark is named apart from its searchbox", async () => {
  await renderProducts();
  expect(screen.getByRole("search", { name: "Product search" })).toContainElement(
    screen.getByRole("searchbox", { name: "Search products" }),
  );
});

it("search and filters write the address", async () => {
  const user = setupUser();
  await renderProducts();
  await user.click(screen.getByRole("combobox", { name: "Stock" }));
  await user.click(screen.getByRole("option", { name: "Sold out" }));
  expect(screen.getByTestId("location").textContent).toBe(`${ROUTES.sellerProducts}?stock=out`);
  expect(bodyRows()).toHaveLength(1);
  await user.click(screen.getByRole("combobox", { name: "Stock" }));
  await user.click(screen.getByRole("option", { name: "Any stock" }));
  await user.type(screen.getByRole("searchbox", { name: "Search products" }), "t-008");
  expect(bodyRows()).toHaveLength(1);
  expect(screen.getByTestId("location").textContent).toBe(`${ROUTES.sellerProducts}?q=t-008`);
});

it("invalid quick stock saves nothing", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  const stock = within(rowOf("Smart watch")).getByRole("spinbutton", { name: "Stock, Smart watch" });
  await user.clear(stock);
  await user.type(stock, "-1{Enter}");
  expect(await within(rowOf("Smart watch")).findByText("Can't be below 0")).toBeInTheDocument();
  expect(stored(store, "item-tt-smart-watch")!.stockNum).toBe(2);
  await user.keyboard("{Escape}");
  expect(stock).toHaveValue("2");
  expect(within(rowOf("Smart watch")).queryByText("Can't be below 0")).toBeNull();
});

it("quick stock saves on Enter", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  const stock = within(rowOf("Smart watch")).getByRole("spinbutton", { name: "Stock, Smart watch" });
  await user.clear(stock);
  await user.type(stock, "7{Enter}");
  expect(stored(store, "item-tt-smart-watch")!.stockNum).toBe(7);
  expect(toast(store)).toBe("Smart watch: stock 7");

  const price = within(rowOf("Smart watch")).getByRole("textbox", { name: "Price, Smart watch" });
  await user.clear(price);
  await user.type(price, "119");
  // leaving the cell saves too
  await user.tab();
  expect(stored(store, "item-tt-smart-watch")!.price).toBe(119);
  expect(toast(store)).toBe("Smart watch: price $119");
});

it("the stock arrows don't save until the cell is left", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  const row = within(rowOf("Smart watch"));
  await user.click(row.getByRole("spinbutton", { name: "Stock, Smart watch" }));
  await user.click(row.getByRole("button", { name: "One more in stock" }));
  await user.click(row.getByRole("button", { name: "One more in stock" }));
  expect(row.getByRole("spinbutton", { name: "Stock, Smart watch" })).toHaveValue("4");
  expect(stored(store, "item-tt-smart-watch")!.stockNum).toBe(2);
  await user.keyboard("{Enter}");
  expect(stored(store, "item-tt-smart-watch")!.stockNum).toBe(4);
});

const draft = (id: string, name: string, sku: string): Item => ({
  id,
  storeId: "store-tick-tock",
  category: "watches",
  name,
  description: "A draft for the test.",
  price: 10,
  stockNum: 1,
  status: "draft",
  sku,
  createdAt: 0,
});

it("bulk delete", async () => {
  const user = setupUser();
  const state = sellerState("acc-mona", Date.now());
  const ordered = draft("item-draft-ordered", "Ordered draft", "T-010");
  const loose = draft("item-draft-loose", "Loose draft", "T-011");
  const order = liveOrder(Date.now(), [{ lines: [{ itemId: ordered.id, name: ordered.name, price: 10, quantity: 1 }] }]);
  const { store } = await renderProducts("", {
    ...state,
    items: [...state.items!, ordered, loose],
    orders: [...state.orders!, order],
  });
  await user.click(screen.getByRole("checkbox", { name: "Select Ordered draft" }));
  await user.click(screen.getByRole("checkbox", { name: "Select Loose draft" }));
  await user.click(screen.getByRole("checkbox", { name: "Select Field watch, 38 mm" }));
  expect(screen.getByText("3 selected")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Delete drafts" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { name: "Delete 1 draft?" })).toBeInTheDocument();
  expect(dialog).toHaveTextContent(
    "This can't be undone. 2 selected products have orders or aren't drafts, so they stay.",
  );
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(stored(store, loose.id)).toBeUndefined();
  expect(stored(store, ordered.id)).toBeDefined();
  expect(stored(store, "item-tt-field-watch-38-mm")).toBeDefined();
  expect(toast(store)).toBe("1 draft deleted");
  // the bulk bar is gone: focus waits on the select-all box
  expect(screen.queryByRole("button", { name: "Delete drafts" })).toBeNull();
  await focusIsOn(selectAll);
});

it("bulk archive", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  await user.click(screen.getByRole("checkbox", { name: "Select Field watch, 38 mm" }));
  await user.click(screen.getByRole("button", { name: "Set status" }));
  await user.click(screen.getByRole("menuitem", { name: "Archived" }));
  expect(within(rowOf("Field watch, 38 mm")).getByText("Archived")).toBeInTheDocument();
  expect(stored(store, "item-tt-field-watch-38-mm")!.status).toBe("archived");
  expect(toast(store)).toBe("1 product archived");
  await focusIsOn(selectAll);
});

it("select all covers the rows shown, and bulk stock adds to each", async () => {
  const user = setupUser();
  const { store } = await renderProducts("?stock=low");
  await user.click(screen.getByRole("checkbox", { name: "Select all shown products" }));
  expect(screen.getByText("2 selected")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Adjust stock" }));
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByRole("textbox", { name: "Change stock by" }), "5");
  await user.click(within(dialog).getByRole("button", { name: "Apply" }));
  expect(stored(store, "item-tt-smart-watch")!.stockNum).toBe(7);
  expect(stored(store, "item-tt-watch-winder-box")!.stockNum).toBe(8);
  expect(stored(store, "item-tt-field-watch-38-mm")!.stockNum).toBe(14);
  expect(toast(store)).toBe("Stock changed on 2 products");
  // neither is low any more, so the table is gone: focus goes to the heading
  expect(screen.getByText("No products match")).toBeInTheDocument();
  await focusIsOn(() => screen.getByRole("heading", { name: "Products", level: 2 }));
});

it("delete or archive per row", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  await user.click(screen.getByRole("button", { name: "More for Chronograph, leather strap" }));
  let menu = within(screen.getByRole("menu"));
  expect(menu.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "More for Smart watch" }));
  menu = within(screen.getByRole("menu"));
  expect(menu.getByRole("menuitem", { name: "Archive" })).toBeInTheDocument();
  expect(menu.queryByRole("menuitem", { name: "Delete" })).toBeNull();
  expect(menu.getByText("Has orders, so it can be archived, not deleted.")).toBeInTheDocument();
  await user.click(menu.getByRole("menuitem", { name: "Archive" }));
  expect(stored(store, "item-tt-smart-watch")!.status).toBe("archived");
  expect(toast(store)).toBe("Smart watch archived");

  await user.click(screen.getByRole("button", { name: "More for Chronograph, leather strap" }));
  await user.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(stored(store, "item-tt-chronograph-leather-strap")).toBeUndefined();
  expect(toast(store)).toBe("Chronograph, leather strap deleted");
  // its row is gone: focus moves to the next row's menu button
  await focusIsOn(() => screen.getByRole("button", { name: "More for Kids' digital watch" }));
});

it("archiving a row the filter hides moves focus to a neighbour", async () => {
  const user = setupUser();
  await renderProducts("?status=active");
  await user.click(screen.getByRole("button", { name: "More for Smart watch" }));
  await user.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Archive" }));
  expect(screen.queryByRole("link", { name: "Smart watch" })).toBeNull();
  await focusIsOn(() => screen.getByRole("button", { name: "More for Field watch, 38 mm" }));
  // the last row has no next one: the row before it
  await user.click(screen.getByRole("button", { name: "More for Watch winder box" }));
  await user.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Archive" }));
  await focusIsOn(() => screen.getByRole("button", { name: "More for Leather watch strap, 20 mm" }));
});


it("Clear selection moves focus to the select-all box", async () => {
  const user = setupUser();
  await renderProducts();
  await user.click(screen.getByRole("checkbox", { name: "Select Smart watch" }));
  await user.click(screen.getByRole("button", { name: "Clear selection" }));
  expect(screen.queryByRole("region", { name: "Selected products" })).toBeNull();
  await focusIsOn(selectAll);
});

it("the menus and the filters' lists take the seller's colour", async () => {
  const user = setupUser();
  await renderProducts();
  const paperOf = (element: HTMLElement) => element.closest(".MuiPaper-root");

  await user.click(screen.getByRole("combobox", { name: "Status" }));
  expect(paperOf(screen.getByRole("listbox"))).toHaveClass("sell");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("combobox", { name: "Stock" }));
  expect(paperOf(screen.getByRole("listbox"))).toHaveClass("sell");
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "More for Smart watch" }));
  expect(paperOf(screen.getByRole("menu"))).toHaveClass("sell");
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("checkbox", { name: "Select Smart watch" }));
  await user.click(screen.getByRole("button", { name: "Set status" }));
  expect(paperOf(screen.getByRole("menu"))).toHaveClass("sell");
});

// -------- variants --------
const STRAP_NAME = "Leather watch strap, 20 mm";

it("variant rows can't be quick-edited", async () => {
  await renderProducts();
  const strap = within(rowOf(STRAP_NAME));
  expect(strap.queryByRole("textbox")).toBeNull();
  expect(strap.queryByRole("spinbutton")).toBeNull();
  expect(strap.getByText("40 across 3 variants")).toBeInTheDocument();
  expect(strap.getByText("$19")).toBeInTheDocument();
  expect(strap.getByRole("link", { name: "Edit variants" })).toHaveAttribute(
    "href",
    ROUTES.sellerProduct("item-tt-leather-watch-strap-20-mm"),
  );
});

it("bulk stock skips variant items", async () => {
  const user = setupUser();
  const { store } = await renderProducts();
  await user.click(screen.getByRole("checkbox", { name: `Select ${STRAP_NAME}` }));
  await user.click(screen.getByRole("checkbox", { name: "Select Field watch, 38 mm" }));
  await user.click(screen.getByRole("button", { name: "Adjust stock" }));
  const dialog = await screen.findByRole("dialog");
  expect(
    within(dialog).getByText(
      "Products with variants are skipped (1). Change their stock per variant on the product page.",
    ),
  ).toBeInTheDocument();
  await user.type(within(dialog).getByRole("textbox", { name: "Change stock by" }), "5");
  await user.click(within(dialog).getByRole("button", { name: "Apply" }));
  expect(stored(store, "item-tt-field-watch-38-mm")!.stockNum).toBe(19);
  expect(stored(store, "item-tt-leather-watch-strap-20-mm")!.stockNum).toBe(40);
});

it("a product whose variants cost different amounts shows \"from\"", async () => {
  await renderProducts("", sellerState("acc-karim", Date.now()));
  expect(within(rowOf("Canvas tote")).getByText("from $29")).toBeInTheDocument();
});
