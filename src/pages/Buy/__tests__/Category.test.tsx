import { afterEach, expect, it } from "vitest";
import { act, cleanup, screen, waitFor, waitForElementToBeRemoved, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NavigateFunction, Route, Routes, useNavigate } from "react-router-dom";
import Category from "../Category";
import { ROUTES, ROUTE_PATTERNS } from "../../../constant/routes";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";
import { LocationProbe } from "../../../test/LocationProbe";
import { buildSeed } from "../../../seed/buildSeed";

afterEach(cleanup);

const renderAt = (route: string, preloadedState?: ReturnType<typeof buildSeed>) =>
  renderWithStore(
    <>
      <Routes>
        <Route path={ROUTE_PATTERNS.category} element={<Category />} />
      </Routes>
      <LocationProbe />
    </>,
    { route, preloadedState },
  );
const location = () => screen.getByTestId("location").textContent;
const chips = () => screen.queryByRole("list", { name: "Active filters" });

it("junk query renders the default listing", () => {
  renderAt(`${ROUTES.category("watches")}?min=abc&sort=zzz&store=%25%25&instock=yes`);
  expect(screen.getByRole("heading", { name: "Watches", level: 2 })).toBeInTheDocument();
  expect(screen.getByText("6 results")).toBeInTheDocument();
  const [first] = screen.getAllByRole("article");
  expect(within(first).getByRole("heading", { level: 3 })).toHaveTextContent("Kids' digital watch");
  expect(chips()).toBeNull();
  // every filter at its default: best-selling, any store, in stock or not
  expect(screen.getByRole("combobox", { name: /^Sort by/ })).toHaveTextContent("Best-selling");
  expect(screen.getByRole("checkbox", { name: "In stock only" })).not.toBeChecked();
  within(screen.getByRole("group", { name: "Store" }))
    .getAllByRole("checkbox")
    .forEach((box) => expect(box).not.toBeChecked());
  expect(screen.getByRole("textbox", { name: "Min" })).toHaveValue("");
  expect(document.title).toBe("Watches · A-Store");
  // the picture's link is hidden, not the stock chip on it
  const stock = within(first).getByText("30 in stock");
  expect(stock.closest('[aria-hidden="true"]')).toBeNull();
  expect(within(first).getByRole("link")).toHaveAttribute("href", ROUTES.product("item-tt-kids-digital-watch"));
});

it("wide: price commits on Enter and on blur", async () => {
  setViewportWidth(1280);
  const user = userEvent.setup();
  renderAt(ROUTES.category("watches"));
  await user.type(screen.getByRole("textbox", { name: "Min" }), "100");
  expect(location()).toBe(ROUTES.category("watches"));
  await user.keyboard("{Enter}");
  expect(location()).toBe(`${ROUTES.category("watches")}?min=100`);
  await user.type(screen.getByRole("textbox", { name: "Max" }), "60");
  await user.tab();
  // min above max: swapped
  expect(location()).toBe(`${ROUTES.category("watches")}?min=60&max=100`);
  expect(within(chips()!).getByText("$60 to $100")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Min" })).toHaveValue("60");
});

it("wide: filters apply at once", async () => {
  setViewportWidth(1280);
  const user = userEvent.setup();
  renderAt(ROUTES.category("accessories"));
  expect(screen.getByText("7 results")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Pocket Signal (3)" })).toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: "In stock only" }));
  expect(location()).toBe(`${ROUTES.category("accessories")}?instock=1`);
  expect(screen.getByText("6 results")).toBeInTheDocument();
  expect(within(chips()!).getByText("In stock only")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Pocket Signal (2)" })).toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: "Carry Co. (2)" }));
  expect(location()).toBe(`${ROUTES.category("accessories")}?store=carry-co&instock=1`);
  expect(screen.getByText("2 results")).toBeInTheDocument();
});

it("chips and Clear all", async () => {
  const user = userEvent.setup();
  renderAt(`${ROUTES.category("bags")}?min=30&max=90&instock=1&sort=price-asc`);
  const list = chips()!;
  expect(within(list).getAllByRole("listitem").map((item) => item.firstChild?.textContent)).toEqual(["$30 to $90", "In stock only"]);
  await user.click(within(list).getByRole("button", { name: "Remove $30 to $90" }));
  expect(location()).toBe(`${ROUTES.category("bags")}?sort=price-asc&instock=1`);
  await user.click(screen.getByRole("button", { name: "Clear all" }));
  expect(location()).toBe(`${ROUTES.category("bags")}?sort=price-asc`);
  expect(chips()).toBeNull();
});

it("one-sided price chips", () => {
  renderAt(`${ROUTES.category("bags")}?min=30`);
  expect(within(chips()!).getByText("From $30")).toBeInTheDocument();
  cleanup();
  renderAt(`${ROUTES.category("bags")}?max=90&store=carry-co,nope`);
  expect(within(chips()!).getAllByRole("listitem").map((item) => item.firstChild?.textContent)).toEqual(["Up to $90", "Carry Co."]);
});

it("sort dropdown shows the active choice", async () => {
  const user = userEvent.setup();
  renderAt(`${ROUTES.category("watches")}?sort=price-desc`);
  const sort = screen.getByRole("combobox", { name: /^Sort by/ });
  expect(sort).toHaveTextContent("Price high to low");
  await user.click(sort);
  await user.click(await screen.findByRole("option", { name: "Newest" }));
  expect(location()).toBe(`${ROUTES.category("watches")}?sort=newest`);
});

it("phone panel counts as you choose", async () => {
  setViewportWidth(360);
  const user = userEvent.setup();
  renderAt(ROUTES.category("accessories"));
  expect(screen.queryByRole("checkbox", { name: "In stock only" })).toBeNull();

  await user.click(screen.getByRole("button", { name: "Filter and sort" }));
  let dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  expect(within(dialog).getByRole("button", { name: "Show 7 results" })).toBeInTheDocument();
  await user.click(within(dialog).getByRole("checkbox", { name: "In stock only" }));
  expect(within(dialog).getByRole("button", { name: "Show 6 results" })).toBeInTheDocument();
  expect(location()).toBe(ROUTES.category("accessories"));

  await user.click(within(dialog).getByRole("button", { name: "Show 6 results" }));
  expect(location()).toBe(`${ROUTES.category("accessories")}?instock=1`);
  await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));

  // × discards the draft
  await user.click(screen.getByRole("button", { name: "Filter and sort (1)" }));
  dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  await user.click(within(dialog).getByRole("radio", { name: "Price high to low" }));
  await user.click(within(dialog).getByRole("checkbox", { name: "In stock only" }));
  expect(within(dialog).getByRole("button", { name: "Show 7 results" })).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Close" }));
  await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));
  expect(location()).toBe(`${ROUTES.category("accessories")}?instock=1`);

  await user.click(screen.getByRole("button", { name: "Filter and sort (1)" }));
  dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  expect(within(dialog).getByRole("checkbox", { name: "In stock only" })).toBeChecked();
  expect(within(dialog).getByRole("radio", { name: "Best-selling" })).toBeChecked();
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Show 6 results" })).toBeInTheDocument());
});

it("wide: On sale checkbox", async () => {
  setViewportWidth(1280);
  const user = userEvent.setup();
  renderAt(ROUTES.category("watches"));
  await user.click(screen.getByRole("checkbox", { name: "On sale" }));
  expect(location()).toBe(`${ROUTES.category("watches")}?sale=1`);
  expect(screen.getByText("2 results")).toBeInTheDocument();
});

it("phone sheet counts it", async () => {
  setViewportWidth(360);
  const user = userEvent.setup();
  renderAt(ROUTES.category("watches"));
  await user.click(screen.getByRole("button", { name: "Filter and sort" }));
  const dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  await user.click(within(dialog).getByRole("checkbox", { name: "On sale" }));
  expect(within(dialog).getByRole("button", { name: "Show 2 results" })).toBeInTheDocument();
});

it("empty result offers Clear all filters", async () => {
  const user = userEvent.setup();
  renderAt(`${ROUTES.category("phones")}?max=10`);
  expect(screen.getByText("0 results")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "No products match" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear all filters" }));
  expect(location()).toBe(ROUTES.category("phones"));
  expect(screen.getByText("2 results")).toBeInTheDocument();
});

it("unknown category is a 404", () => {
  renderAt("/c/shoes");
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});

it("phone: Back with the sheet open closes it", async () => {
  setViewportWidth(360);
  const user = userEvent.setup();
  let navigate: NavigateFunction = () => undefined;
  const NavigateProbe = () => {
    navigate = useNavigate();
    return null;
  };
  renderWithStore(
    <>
      <Routes>
        <Route path={ROUTE_PATTERNS.category} element={<Category />} />
      </Routes>
      <LocationProbe />
      <NavigateProbe />
    </>,
    { routerEntries: [ROUTES.category("accessories"), `${ROUTES.category("accessories")}?instock=1`] },
  );
  await user.click(screen.getByRole("button", { name: "Filter and sort (1)" }));
  const dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  expect(within(dialog).getByRole("checkbox", { name: "In stock only" })).toBeChecked();
  act(() => navigate(-1));
  expect(location()).toBe(ROUTES.category("accessories"));
  await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));
  // opened again, the sheet starts from the page's filters, not the old draft
  await user.click(screen.getByRole("button", { name: "Filter and sort" }));
  const again = await screen.findByRole("dialog", { name: "Filter and sort" });
  expect(within(again).getByRole("checkbox", { name: "In stock only" })).not.toBeChecked();
});

it("the stock chip follows the store's low-stock threshold", () => {
  const diverStock = () => {
    const card = screen
      .getAllByRole("article")
      .find((article) => within(article).queryByRole("heading", { name: "Diver watch, steel" }))!;
    return card.querySelector(".stock")!.textContent;
  };
  // the default threshold (3): 5 left is plain stock
  renderAt(ROUTES.category("watches"));
  expect(diverStock()).toBe("5 in stock");
  cleanup();

  // Tick & Tock warns at 5
  const seed = buildSeed(Date.now());
  const stores = seed.stores.map((store) =>
    store.id === "store-tick-tock" ? { ...store, lowStockAt: 5 } : store,
  );
  renderAt(ROUTES.category("watches"), { ...seed, stores });
  expect(diverStock()).toBe("Only 5 left");
});

it("sort by customer rating", () => {
  renderAt(`${ROUTES.category("watches")}?sort=rating`);
  expect(screen.getByRole("combobox", { name: /^Sort by/ })).toHaveTextContent("Customer rating");
  const [first] = screen.getAllByRole("article");
  expect(within(first).getByRole("heading", { level: 3 })).toHaveTextContent("Field watch, 38 mm");
  expect(within(first).getByLabelText("Rated 5.0 out of 5 from 1 review")).toBeInTheDocument();
});

it("phone sheet: the rating sort and filter go in the draft", async () => {
  setViewportWidth(360);
  const user = userEvent.setup();
  renderAt(ROUTES.category("watches"));
  await user.click(screen.getByRole("button", { name: "Filter and sort" }));
  const dialog = await screen.findByRole("dialog", { name: "Filter and sort" });
  await user.click(within(dialog).getByRole("radio", { name: "Customer rating" }));
  await user.click(within(dialog).getByRole("radio", { name: "4 stars & up" }));
  expect(within(dialog).getByRole("button", { name: "Show 2 results" })).toBeInTheDocument();
  expect(location()).toBe(ROUTES.category("watches"));
  await user.click(within(dialog).getByRole("button", { name: "Show 2 results" }));
  expect(location()).toBe(`${ROUTES.category("watches")}?sort=rating&rating=4`);
  await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));
  expect(screen.getByRole("button", { name: "Filter and sort (1)" })).toBeInTheDocument();
});
