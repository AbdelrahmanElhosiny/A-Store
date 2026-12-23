import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RootState } from "../../../app/store";
import { ROUTES } from "../../../constant/routes";
import { decreaseStock } from "../../../features/itemSlice";
import type { TourStepId } from "../../../features/tour/stepIds";
import { showTour } from "../../../features/tour/tourSlice";
import type { Address, BuyerAccount, Item, PaymentMethod } from "../../../features/types";
import RouterIndex from "../../../routes/Index";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { startVisitor } from "../../../test/tourVisitor";
import { setViewportWidth } from "../../../test/viewport";
import TourSpotlight from "../TourSpotlight";

// A lit control that can't work, or leads back to the same card, would leave
// the visitor stuck. Each case here is followed until the tour goes on, by
// pressing only what's lit.

vi.setConfig({ testTimeout: 20_000 });

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.isConnected ? new DOMRect(200, 150, 120, 40) : new DOMRect(0, 0, 0, 0);
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(190);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(left, 50)); });
  }
};
const layer = () => document.querySelector<HTMLElement>("[data-tour-layer]")!;
const card = () => layer().querySelector<HTMLElement>('section[aria-label="Guided tour"]')!;
const cardButton = (name: string) => within(card()).getByRole("button", { name });
const marked = (name: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
const isLit = (name: string) => waitFor(() => expect(layer().dataset.lit).toBe(name), { timeout: 5_000 });
// only what's lit can be pressed
const lit = () => within(marked(layer().dataset.lit!)[0]);
const pressLit = (name: string | RegExp) => fireEvent.click(lit().getByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(lit().getByLabelText(label), { target: { value } });

const openAt = async (
  id: TourStepId,
  { width = 1280, route, change = (state) => state }: {
    width?: number; route?: string; change?: (state: RootState, itemId: string) => RootState;
  } = {},
) => {
  setViewportWidth(width);
  const visitor = startVisitor();
  visitor.walkTo(id);
  visitor.store.dispatch(showTour());
  const { store } = renderWithStore(
    <><RouterIndex /><TourSpotlight onExit={() => {}} /><LocationProbe /></>,
    {
      preloadedState: change(visitor.store.getState(), visitor.place().itemId ?? ""),
      route: route ?? visitor.world().pathname,
    },
  );
  await wait(600);
  return { store, itemId: visitor.place().itemId!, step: () => store.getState().tour.place?.step };
};

const withAhmed = (changes: Partial<BuyerAccount>) => (state: RootState): RootState => ({
  ...state,
  accounts: state.accounts.map((account) =>
    account.id === "acc-ahmed" && account.role === "buyer" ? { ...account, ...changes } : account),
});
const withItem = (changes: Partial<Item>) => (state: RootState, itemId: string): RootState => ({
  ...state,
  items: state.items.map((item) => (item.id === itemId ? { ...item, ...changes } : item)),
});

describe("the search", () => {
  const box = () => lit().getByRole("searchbox", { name: "Search A-Store" });
  const scope = () => lit().getByRole("combobox", { name: "Search in" });
  const search = () => fireEvent.submit(marked("site-search")[0]);

  it("from a category page, filled in, finds the product", async () => {
    const { step } = await openAt("search", { route: ROUTES.category("phones") });
    await isLit("site-search");
    expect(scope()).toHaveValue("phones");
    fireEvent.click(cardButton("Fill form"));
    expect(box()).toHaveValue("Nile dress watch");
    expect(scope()).toHaveValue("all");
    search();
    await waitFor(() => expect(step()).toBe("open-product"));
  });

  it("typed wrong, the card offers to fill in the right name", async () => {
    const { step } = await openAt("search", { route: ROUTES.search("nothing like it") });
    await waitFor(() => expect(card()).toHaveTextContent("It isn't in these results"));
    // searching for the same again would lead nowhere
    fireEvent.click(cardButton("Fill form"));
    expect(box()).toHaveValue("Nile dress watch");
    await wait(500);
    fireEvent.click(cardButton("Next"));
    await waitFor(() => expect(step()).toBe("open-product"));
  });

  it("from a category page, typed, the card says how to find it", async () => {
    const { step } = await openAt("search", { route: ROUTES.category("phones") });
    await isLit("site-search");
    fireEvent.change(box(), { target: { value: "nile dress" } });
    search();
    await waitFor(() => expect(card()).toHaveTextContent("It isn't in these results"));
    expect(card()).toHaveTextContent("choose All categories and check the name: Nile dress watch");
    expect(within(layer()).getByRole("status")).toHaveTextContent("It isn't in these results");
    expect(step()).toBe("search");
    fireEvent.change(scope(), { target: { value: "all" } });
    search();
    await waitFor(() => expect(step()).toBe("open-product"));
  });

  it("filters set on the search page before are gone after searching again", async () => {
    const { step } = await openAt("search", {
      route: "/search?q=nile&category=watches&min=5000&store=carry-co&sale=1&rating=4",
    });
    await waitFor(() => expect(card()).toHaveTextContent("It isn't in these results"));
    fireEvent.change(box(), { target: { value: "Nile dress watch" } });
    fireEvent.change(scope(), { target: { value: "all" } });
    search();
    await waitFor(() => expect(step()).toBe("open-product"));
    expect(screen.getByTestId("location").textContent).not.toMatch(/min|store|sale|rating|category/);
  });

  it("phones have no categories to choose, so the card speaks of the name only", async () => {
    const { step } = await openAt("search", { width: 390, route: ROUTES.search("nothing like it") });
    await waitFor(() => expect(card()).toHaveTextContent("It isn't in these results"));
    expect(card()).toHaveTextContent("check the name: Nile dress watch");
    expect(card()).not.toHaveTextContent("All categories");
    fireEvent.change(box(), { target: { value: "Nile dress watch" } });
    search();
    await waitFor(() => expect(step()).toBe("open-product"));
  });
});

describe("placing the order", () => {
  const isPlaced = async (step: () => string | undefined) => {
    await isLit("place-order");
    expect(card()).toHaveTextContent("Press Place order.");
    await waitFor(() => expect(marked("place-order")[0]).toHaveFocus());
    fireEvent.click(marked("place-order")[0]);
    await waitFor(() => expect(step()).toBe("follow-order"));
  };
  const fillAddress = () => {
    type("Label (Home, Work)", "Home");
    type("Full name", "Ahmed Hassan");
    type("Address line 1", "1 Nile Street");
    type("City", "Cairo");
    type("ZIP code", "11511");
    type("Phone", "01012345678");
  };
  const incomplete: Address = {
    id: "addr-old", label: "Old", name: "Ahmed Hassan", line1: "1 Nile Street", city: "", zipCode: "11511",
    phoneNum: "01012345678", isDefault: true,
  };
  const declining: PaymentMethod = {
    id: "pm-no", kind: "card", brand: "visa", last4: "0002", expMonth: 12, expYear: 2040, holder: "Ahmed",
    isDefault: true, declines: true,
  };
  const cod: PaymentMethod = { id: "cod", kind: "cod", isDefault: false };

  it("without an address: the card asks for one, and the form is lit", async () => {
    const { store, step } = await openAt("address-payment", { change: withAhmed({ addresses: [] }) });
    await isLit("checkout-address");
    expect(step()).toBe("place-order");
    expect(card()).toHaveTextContent("Add an address");
    // nothing on it is out of reach
    expect(layer().querySelector(".pane")).toBeNull();
    pressLit("Add a new address");
    await isLit("checkout-form");
    // Esc: back to where the form is opened from
    fireEvent.keyDown(marked("checkout-form")[0], { key: "Escape" });
    await isLit("checkout-address");
    pressLit("Add a new address");
    await isLit("checkout-form");
    await waitFor(() => expect(marked("checkout-form")[0]).toContainElement(document.activeElement as HTMLElement));
    fillAddress();
    pressLit("Add address");
    await isPlaced(step);
    expect(store.getState().orders.some(({ shipTo }) => shipTo.line1 === "1 Nile Street")).toBe(true);
  });

  it("with an incomplete one: it can be put right", async () => {
    const { step } = await openAt("place-order", { change: withAhmed({ addresses: [incomplete] }) });
    await isLit("checkout-address");
    pressLit("Change");
    pressLit("Edit Old");
    await isLit("checkout-form");
    type("City", "Cairo");
    pressLit("Save address");
    await isPlaced(step);
  });

  it("with a declined card: the ways to pay are lit until another is picked", async () => {
    const { store, step } = await openAt("place-order", {
      change: withAhmed({ paymentMethods: [cod, declining] }),
    });
    await isLit("place-order");
    const before = store.getState().orders.length;
    fireEvent.click(marked("place-order")[0]);
    await isLit("checkout-payment");
    expect(card()).toHaveTextContent("Pay another way");
    // where the page itself puts it
    await waitFor(() => expect(lit().getByRole("alert")).toHaveFocus());
    // the keyboard stays in the lit part and the card
    for (let i = 0; i < 8; i += 1) {
      fireEvent.keyDown(document.activeElement!, { key: "Tab" });
      const at = document.activeElement as HTMLElement;
      expect(marked("checkout-payment")[0].contains(at) || card().contains(at)).toBe(true);
    }
    expect(store.getState().orders).toHaveLength(before);
    fireEvent.click(lit().getByRole("radio", { name: /Cash on delivery/ }));
    await isPlaced(step);
  });

  it("with a declined card: adding one works too", async () => {
    const { store, step } = await openAt("place-order", {
      change: withAhmed({ paymentMethods: [cod, declining] }),
    });
    await isLit("place-order");
    fireEvent.click(marked("place-order")[0]);
    await isLit("checkout-payment");
    pressLit("Add a card");
    await isLit("checkout-form");
    pressLit("Cancel");
    await isLit("checkout-payment");
    pressLit("Add a card");
    await isLit("checkout-form");
    pressLit("Use test Visa");
    type("Name on card", "Ahmed Hassan");
    type("Expiry (MM/YY)", "1240");
    type("Security code", "123");
    pressLit("Save card");
    await isPlaced(step);
    expect(store.getState().orders.some(({ payment }) => payment.label === "Visa ending 4242")).toBe(true);
  });

  it("the first press on a form's button isn't lost to the empty field's error", async () => {
    await openAt("place-order", { change: withAhmed({ addresses: [] }) });
    await isLit("checkout-address");
    pressLit("Add a new address");
    await isLit("checkout-form");
    const field = lit().getByLabelText("Label (Home, Work)");
    await waitFor(() => expect(field).toHaveFocus());
    const submit = lit().getByRole("button", { name: "Add address" });
    // false: the browser's own focus change was stopped, so the field isn't left
    expect(fireEvent.mouseDown(submit)).toBe(false);
    // another field takes the focus as usual, and so does a button once this one is filled in
    expect(fireEvent.mouseDown(lit().getByLabelText("City"))).toBe(true);
    fireEvent.change(field, { target: { value: "Home" } });
    expect(fireEvent.mouseDown(submit)).toBe(true);
  });

  it("more than there is left: what's left is ordered", async () => {
    const { store, itemId, step } = await openAt("place-order", {
      change: (state, id) => withAhmed({ cart: [{ itemId: id, quantity: 5 }] })(state),
    });
    act(() => { store.dispatch(decreaseStock([{ itemId, quantity: 10 }])); });
    await isPlaced(step);
    const line = store.getState().orders.flatMap(({ shipments }) => shipments)
      .flatMap(({ lines }) => lines).find((one) => one.itemId === itemId);
    expect(line?.quantity).toBe(2);
  });

  it("sold out at checkout: says so and starts with a new product", async () => {
    const { store, itemId, step } = await openAt("place-order");
    await isLit("place-order");
    act(() => { store.dispatch(decreaseStock([{ itemId, quantity: 12 }])); });
    await waitFor(() => expect(step()).toBe("open-products"));
    await waitFor(() => expect(card()).toHaveTextContent("can't be bought any more"));
    expect(cardButton("Take me there")).toBeEnabled();
  });
});

describe("a product with options", () => {
  const variant = (n: number, stockNum: number) =>
    ({ id: `item-tour-v${n}`, values: [n === 1 ? "Black" : "Brown"], price: 89, stockNum, sku: `T-${n}` });
  const options = {
    options: [{ name: "Strap", values: ["Black", "Brown"] }],
    variants: [variant(1, 0), variant(2, 5)],
    stockNum: 5,
  };

  it("the one in the cart sold out at checkout: the other can be added", async () => {
    const { store, step } = await openAt("place-order", {
      change: (state, id) =>
        withAhmed({ cart: [{ itemId: id, variantId: "item-tour-v1", quantity: 1 }] })(withItem(options)(state, id)),
    });
    await waitFor(() => expect(step()).toBe("add-to-cart"));
    await waitFor(() => expect(cardButton("Take me there")).toBeEnabled(), { timeout: 5_000 });
    fireEvent.click(cardButton("Take me there"));
    await isLit("add-to-cart");
    pressLit("Add to cart");
    await waitFor(() => expect(step()).toBe("open-cart"));
    expect(store.getState().accounts.find(({ id }) => id === "acc-ahmed")).toMatchObject({
      cart: [{ variantId: "item-tour-v1" }, { variantId: "item-tour-v2" }],
    });
  });

  it("Sold out isn't lit: the card leads to one that isn't", async () => {
    const { itemId, step } = await openAt("add-to-cart", {
      change: withItem(options), route: `${ROUTES.product("item-tour")}?variant=item-tour-v1`,
    });
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
    await waitFor(() => expect(cardButton("Take me there")).toBeEnabled(), { timeout: 5_000 });
    fireEvent.click(cardButton("Take me there"));
    await isLit("add-to-cart");
    expect(screen.getByTestId("location")).toHaveTextContent(ROUTES.product(itemId));
    pressLit("Add to cart");
    await waitFor(() => expect(step()).toBe("open-cart"));
  });
});
