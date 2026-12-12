import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NavigateFunction, useNavigate } from "react-router-dom";
import RouterIndex from "../../../routes/Index";
import { ROUTES } from "../../../constant/routes";
import { removeAddress } from "../../../features/accountsSlice";
import { buildSeed } from "../../../seed/buildSeed";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import { fill } from "../../../test/fill";
import { selectCartCount, selectShipmentsForStore } from "../../../features/selectors";
import { storeFigures } from "../../../features/storeStats";
import { Address, BuyerAccount, CartLine, Item, PaymentMethod } from "../../../features/types";

const WATCH = "item-tt-smart-watch"; // $129, 2 in stock
const BACKPACK = "item-cc-city-backpack"; // $65, 8 in stock
const CHRONOGRAPH = "item-tt-chronograph-leather-strap"; // sold out
const CART: CartLine[] = [
  { itemId: WATCH, quantity: 1 },
  { itemId: BACKPACK, quantity: 1 },
];
const EXPIRED: PaymentMethod = {
  id: "pm-ahmed-0005", kind: "card", brand: "amex", last4: "0005", expMonth: 1, expYear: 2020, isDefault: false,
};

// Back and typed addresses, from inside the router
let navigate: NavigateFunction;
const NavigateProbe = () => {
  navigate = useNavigate();
  return null;
};
const app = <><RouterIndex /><LocationProbe /><NavigateProbe /></>;

// Fake timers: dialogs animate in and out without real waits. Animation
// frames too: with jsdom's own, the route focus frame never fired in a later
// test once an earlier one had gone back to real timers.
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
const finishTransitions = () => act(() => { vi.advanceTimersByTime(1000); });

// The seed at the page's own time: its cards expire months from its `now`
const renderCheckout = ({
  buyerId = "acc-ahmed" as string | null,
  cart = CART,
  changeMethods = (methods: PaymentMethod[]) => methods,
  changeAddresses = (addresses: Address[]) => addresses,
  changeItems = (items: Item[]) => items,
} = {}) => {
  const seed = buildSeed(Date.now());
  const accounts = seed.accounts.map((account) =>
    account.id === buyerId && account.role === "buyer"
      ? {
        ...account,
        cart,
        addresses: changeAddresses(account.addresses),
        paymentMethods: changeMethods(account.paymentMethods),
      }
      : account);
  return renderWithStore(app, {
    routerEntries: [ROUTES.cart, ROUTES.checkout],
    preloadedState: {
      ...seed,
      accounts,
      items: changeItems(seed.items),
      session: { ...seed.session, buyerId, guestCart: buyerId ? [] : cart },
    },
  });
};
type Rendered = ReturnType<typeof renderCheckout>;

const main = () => within(screen.getByRole("main"));
const step = (name: string) => within(main().getByRole("region", { name }));
// what a step has picked right now
const current = (name: string) => within(step(name).getByRole("status"));
const summaryRow = (term: string) => main().getByText(term).closest("div")!;
const location = () => screen.getByTestId("location").textContent;

const ahmed = ({ store }: Rendered) =>
  store.getState().accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;
const stockOf = ({ store }: Rendered, id: string) =>
  store.getState().items.find((item) => item.id === id)!.stockNum;
const newOrder = ({ store }: Rendered) =>
  store.getState().orders.find(({ number }) => number === "A-10014");

// The layout loads its animation code once the page is idle (1 s after
// load in jsdom). Let that land inside act, not in the middle of a later step.
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(1_050);
    await import("../../../styles/motionFeatures");
  });
const openCheckout = async () => {
  await within(await screen.findByRole("main")).findByRole("heading", { name: "Checkout", level: 2 });
  await settle();
};

it("defaults are picked", async () => {
  renderCheckout();
  await openCheckout();
  expect(document.title).toBe("Checkout · A-Store");
  expect(current("1. Ship to").getByText("Home")).toBeInTheDocument();
  expect(current("1. Ship to").getByText("14 Nile Street, Cairo")).toBeInTheDocument();
  expect(current("2. Pay with").getByText("Visa ending 4242")).toBeInTheDocument();
  const review = step("3. Review");
  expect(review.getByRole("heading", { name: "Ships from Tick & Tock" })).toBeInTheDocument();
  expect(review.getByRole("heading", { name: "Ships from Carry Co." })).toBeInTheDocument();
  expect(summaryRow("Delivery")).toHaveTextContent("Free");
  expect(summaryRow("Order total")).toHaveTextContent("$194");
  expect(review.getByText("Demo store: no payment is taken.")).toBeInTheDocument();
  expect(review.getByRole("button", { name: "Place order" })).toBeEnabled();
});

describe("Change and Add new", () => {
  it("picks another address", async () => {
    const user = setupUser();
    renderCheckout();
    await openCheckout();
    await user.click(step("1. Ship to").getByRole("button", { name: "Change" }));
    expect(step("1. Ship to").getAllByRole("radio")).toHaveLength(2);
    expect(step("1. Ship to").getByRole("radio", { name: /^Home/ })).toBeChecked();
    await user.click(step("1. Ship to").getByRole("radio", { name: /^Work/ }));
    expect(current("1. Ship to").getByText("Smart Village, Building B2, Giza")).toBeInTheDocument();
  });

  it("adds a new address and picks it", async () => {
    const user = setupUser();
    const rendered = renderCheckout();
    await openCheckout();
    await user.click(step("1. Ship to").getByRole("button", { name: "Add a new address" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Add a new address" }));
    await fill(user, await dialog.findByRole("textbox", { name: "Label (Home, Work)" }), "Gym");
    await fill(user, dialog.getByRole("textbox", { name: "Full name" }), "Ahmed Hassan");
    await fill(user, dialog.getByRole("textbox", { name: "Address line 1" }), "3 Tahrir Square");
    await fill(user, dialog.getByRole("textbox", { name: "City" }), "Cairo");
    await fill(user, dialog.getByRole("textbox", { name: "ZIP code" }), "11512");
    await fill(user, dialog.getByRole("textbox", { name: "Phone" }), "+20 100 000 0009");
    await user.click(dialog.getByRole("button", { name: "Add address" }));
    await finishTransitions();
    expect(ahmed(rendered).addresses.map(({ label }) => label)).toEqual(["Home", "Work", "Gym"]);
    expect(current("1. Ship to").getByText("Gym")).toBeInTheDocument();
    expect(current("1. Ship to").getByText("3 Tahrir Square, Cairo")).toBeInTheDocument();
  });

  it("edits an address in place", async () => {
    const user = setupUser();
    const rendered = renderCheckout();
    await openCheckout();
    await user.click(step("1. Ship to").getByRole("button", { name: "Change" }));
    await user.click(step("1. Ship to").getByRole("button", { name: "Edit Work" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Edit address" }));
    expect(await dialog.findByRole("textbox", { name: "Address line 1" })).toHaveValue("Smart Village, Building B2");
    const city = dialog.getByRole("textbox", { name: "City" });
    expect(city).toHaveValue("Giza");
    await user.clear(city);
    await user.type(city, "Cairo");
    await user.click(dialog.getByRole("button", { name: "Save address" }));
    await finishTransitions();
    expect(ahmed(rendered).addresses.find(({ label }) => label === "Work")).toMatchObject({ city: "Cairo" });
    expect(step("1. Ship to").getByRole("radio", { name: /^Work/ })).toHaveAccessibleName(
      expect.stringContaining("Smart Village, Building B2, Cairo"),
    );
  });

  it("an incomplete address can't be picked, and says what to fix", async () => {
    const user = setupUser();
    // two problems: the first field in the form is the one named
    renderCheckout({
      changeAddresses: (addresses) =>
        addresses.map((a) => (a.label === "Work" ? { ...a, line1: "", phoneNum: "12" } : a)),
    });
    await openCheckout();
    await user.click(step("1. Ship to").getByRole("button", { name: "Change" }));
    const work = step("1. Ship to").getByRole("radio", { name: /^Work/ });
    expect(work).toBeDisabled();
    expect(work).toHaveAccessibleName(expect.stringContaining("Incomplete: Enter a delivery address"));
    expect(step("1. Ship to").getByRole("radio", { name: /^Home/ })).toBeChecked();
  });

  it("with no usable address, Place order waits for one", async () => {
    renderCheckout({
      changeAddresses: (addresses) => addresses.map((a) => ({ ...a, city: "" })),
    });
    await openCheckout();
    expect(current("1. Ship to").getByText("Add an address to place the order.")).toBeInTheDocument();
    expect(main().getByRole("button", { name: "Place order" })).toBeDisabled();
  });

  it("an expired card can't be picked", async () => {
    const user = setupUser();
    renderCheckout({ changeMethods: (methods) => [...methods, EXPIRED] });
    await openCheckout();
    await user.click(step("2. Pay with").getByRole("button", { name: "Change" }));
    const pay = step("2. Pay with");
    expect(pay.getAllByRole("radio")).toHaveLength(3);
    const expired = pay.getByRole("radio", { name: /American Express ending 0005/ });
    expect(expired).toBeDisabled();
    expect(expired).toHaveAccessibleName(expect.stringContaining("Expired 01/20"));
    expect(pay.getByRole("radio", { name: /^Visa ending 4242/ })).toBeChecked();
  });

  it("an expired default card isn't preselected", async () => {
    renderCheckout({
      changeMethods: (methods) => [
        { ...EXPIRED, isDefault: true },
        ...methods.map((m) => ({ ...m, isDefault: false })),
      ],
    });
    await openCheckout();
    expect(current("2. Pay with").getByText("Cash on delivery")).toBeInTheDocument();
    expect(current("2. Pay with").queryByText(/American Express/)).toBeNull();
  });

  it("adds a card and picks it", async () => {
    const user = setupUser();
    const rendered = renderCheckout();
    await openCheckout();
    await user.click(step("2. Pay with").getByRole("button", { name: "Add a card" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Add a card" }));
    await fill(user, await dialog.findByRole("textbox", { name: "Card number" }), "5555555555554444");
    await fill(user, dialog.getByRole("textbox", { name: "Name on card" }), "Ahmed Hassan");
    await fill(user, dialog.getByRole("textbox", { name: "Expiry (MM/YY)" }), "1239");
    await fill(user, dialog.getByRole("textbox", { name: "Security code" }), "123");
    await user.click(dialog.getByRole("button", { name: "Save card" }));
    await finishTransitions();
    expect(ahmed(rendered).paymentMethods.map(({ last4 }) => last4 ?? "cod")).toEqual(["4242", "cod", "4444"]);
    expect(current("2. Pay with").getByText("Mastercard ending 4444")).toBeInTheDocument();
  });
});

// The first test here to open an order page, so its lazy routes suspend on
// the way: focus must wait for the order page, not land on the hidden
// checkout heading. (It doesn't check the checkout's prefetch itself.)
it("place order, and focus lands on the new order", async () => {
  const user = setupUser();
  const rendered = renderCheckout();
  await openCheckout();
  // what the page fetched once idle has arrived
  await act(() => vi.dynamicImportSettled());
  await user.click(main().getByRole("button", { name: "Place order" }));
  const order = newOrder(rendered)!;
  await waitFor(() => expect(location()).toBe(ROUTES.accountOrder(order.id)));
  await waitFor(() =>
    expect(main().getByRole("heading", { name: "Order A-10014", level: 2 })).toHaveFocus(),
  );
  expect(await main().findByText("Order A-10014 placed")).toBeInTheDocument();
  expect(ahmed(rendered).cart).toEqual([]);
  expect(stockOf(rendered, WATCH)).toBe(1);
  expect(stockOf(rendered, BACKPACK)).toBe(7);
  expect(order.shipments).toHaveLength(2);
  expect(order.shipTo.line1).toBe("14 Nile Street");
  expect(order.payment).toEqual({ kind: "card", label: "Visa ending 4242" });
});

it("back after placing does not reorder", async () => {
  const user = setupUser();
  const rendered = renderCheckout();
  await openCheckout();
  await user.click(main().getByRole("button", { name: "Place order" }));
  await waitFor(() => expect(location()).toMatch(/^\/account\/orders\//));
  act(() => navigate(-1));
  await waitFor(() => expect(location()).toBe(ROUTES.cart));
  expect(await main().findByText("Your cart is empty")).toBeInTheDocument();
  act(() => navigate(ROUTES.checkout));
  await waitFor(() => expect(location()).toBe(ROUTES.cart));
  expect(rendered.store.getState().orders).toHaveLength(14);
});

describe("double click places one order", () => {
  it("a double click", async () => {
    const user = setupUser();
    const rendered = renderCheckout();
    await openCheckout();
    await user.dblClick(main().getByRole("button", { name: "Place order" }));
    await waitFor(() => expect(location()).toMatch(/^\/account\/orders\//));
    expect(rendered.store.getState().orders).toHaveLength(14);
  });

  it("a second click before the page re-renders", async () => {
    const rendered = renderCheckout();
    await openCheckout();
    const place = main().getByRole("button", { name: "Place order" });
    act(() => {
      place.click();
      place.click();
    });
    await waitFor(() => expect(location()).toMatch(/^\/account\/orders\//));
    expect(rendered.store.getState().orders).toHaveLength(14);
    // the second click is ignored, not read as an empty cart
    expect(rendered.store.getState().notification.message).not.toBe("Nothing in your cart could be ordered.");
  });
});

it("removed address falls back to the new default", async () => {
  const user = setupUser();
  const rendered = renderCheckout();
  await openCheckout();
  await user.click(step("1. Ship to").getByRole("button", { name: "Change" }));
  await user.click(step("1. Ship to").getByRole("radio", { name: /^Work/ }));
  expect(current("1. Ship to").getByText("Work")).toBeInTheDocument();
  const work = ahmed(rendered).addresses.find(({ label }) => label === "Work")!;
  act(() => { rendered.store.dispatch(removeAddress({ buyerId: "acc-ahmed", id: work.id })); });
  expect(current("1. Ship to").getByText("Home")).toBeInTheDocument();
  await user.click(main().getByRole("button", { name: "Place order" }));
  expect(newOrder(rendered)?.shipTo.label).toBe("Home");
});

it("archived and sold-out lines are not ordered", async () => {
  const user = setupUser();
  // archived in the data, not through updateItem (which will clear carts)
  const rendered = renderCheckout({
    cart: [...CART, { itemId: CHRONOGRAPH, quantity: 1 }],
    changeItems: (items) =>
      items.map((item) => (item.id === BACKPACK ? { ...item, status: "archived" } : item)),
  });
  await openCheckout();
  const skipped = within(step("3. Review").getByRole("list", { name: "Won't be ordered" }));
  expect(skipped.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "City backpack: No longer available",
    "Chronograph, leather strap: Sold out",
  ]);
  expect(summaryRow("Order total")).toHaveTextContent("$129");
  await user.click(main().getByRole("button", { name: "Place order" }));
  const order = newOrder(rendered)!;
  expect(order.shipments).toHaveLength(1);
  expect(ahmed(rendered).cart).toEqual([
    { itemId: BACKPACK, quantity: 1 },
    { itemId: CHRONOGRAPH, quantity: 1 },
  ]);
  await waitFor(() => expect(location()).toBe(ROUTES.accountOrder(order.id)));
});

it("guest is asked to log in", async () => {
  const user = setupUser();
  renderCheckout({ buyerId: null });
  expect(await within(await screen.findByRole("main")).findByRole("heading", { name: "Log in to check out", level: 2 })).toBeInTheDocument();
  await settle();
  expect(main().getByText("Your cart (2 items) comes with you.")).toBeInTheDocument();
  await user.click(main().getByRole("button", { name: "Log in" }));
  await user.click(await screen.findByRole("button", { name: /Log in as Omar/ }));
  await finishTransitions();
  expect(await main().findByRole("heading", { name: "Checkout", level: 2 })).toBeInTheDocument();
  expect(current("1. Ship to").getByText("8 Corniche Road, Alexandria")).toBeInTheDocument();
  expect(summaryRow("Order total")).toHaveTextContent("$194");
});

describe("empty cart redirects", () => {
  it.each([
    ["a buyer", "acc-ahmed"],
    ["a guest", null],
  ])("for %s", async (_, buyerId) => {
    renderCheckout({ buyerId, cart: [] });
    await waitFor(() => expect(location()).toBe(ROUTES.cart));
    expect(await main().findByText("Your cart is empty")).toBeInTheDocument();
  });

  it("when nothing in the cart can be ordered", async () => {
    renderCheckout({ cart: [{ itemId: CHRONOGRAPH, quantity: 1 }] });
    await waitFor(() => expect(location()).toBe(ROUTES.cart));
  });
});

// Review focus 4: the double-click guard is released and the order number
// isn't used up, so the next method places A-10014.
it("declined, then cash on delivery places A-10014", async () => {
  const user = setupUser();
  const rendered = renderCheckout({ buyerId: "acc-omar", cart: [{ itemId: WATCH, quantity: 1 }] });
  await openCheckout();
  await act(() => vi.dynamicImportSettled());
  await user.click(step("2. Pay with").getByRole("button", { name: "Change" }));
  await user.click(step("2. Pay with").getByRole("radio", { name: /Visa ending 0002/ }));
  await user.click(main().getByRole("button", { name: "Place order" }));

  const alert = await step("2. Pay with").findByRole("alert");
  expect(alert).toHaveTextContent("Card declined");
  expect(alert).toHaveTextContent(
    "The bank declined Visa ending 0002. Pick another payment method, then place the order again.",
  );
  await waitFor(() => expect(document.activeElement).toBe(alert));
  expect(location()).toBe(ROUTES.checkout);
  expect(rendered.store.getState().orders).toHaveLength(13);
  expect(selectCartCount(rendered.store.getState())).toBe(1);

  await user.click(step("2. Pay with").getByRole("radio", { name: /Cash on delivery/ }));
  expect(step("2. Pay with").queryByRole("alert")).toBeNull();

  await user.click(main().getByRole("button", { name: "Place order" }));
  const orders = rendered.store.getState().orders;
  const newest = orders[orders.length - 1];
  expect(newest.number).toBe("A-10014");
  await waitFor(() => expect(location()).toBe(ROUTES.accountOrder(newest.id)));
  expect(await main().findByText("Order A-10014 placed")).toBeInTheDocument();
});

it("a second decline moves focus to the alert again", async () => {
  const user = setupUser();
  const rendered = renderCheckout({ buyerId: "acc-omar", cart: [{ itemId: WATCH, quantity: 1 }] });
  await openCheckout();
  await user.click(step("2. Pay with").getByRole("button", { name: "Change" }));
  await user.click(step("2. Pay with").getByRole("radio", { name: /Visa ending 0002/ }));
  const place = main().getByRole("button", { name: "Place order" });
  await user.click(place);
  const alert = await step("2. Pay with").findByRole("alert");
  await waitFor(() => expect(alert).toHaveFocus());
  await user.click(place);
  await waitFor(() => expect(step("2. Pay with").getByRole("alert")).toHaveFocus());
  expect(place).toBeEnabled();
  expect(rendered.store.getState().orders).toHaveLength(13);
});

describe("delivery fee per shipment", () => {
  const TOTE = "item-cc-canvas-tote";
  const group = (store: string) =>
    within(step("3. Review").getByRole("heading", { name: `Ships from ${store}` }).closest("div")!);
  const feeCart: CartLine[] = [
    { itemId: WATCH, quantity: 1 },
    { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
  ];
  const carryRevenue = ({ store }: Rendered) =>
    storeFigures(selectShipmentsForStore(store.getState(), "store-carry-co"), 0, Date.now()).revenue;

  it("delivery fee per shipment", async () => {
    const user = setupUser();
    const rendered = renderCheckout({ cart: feeCart });
    await openCheckout();
    const before = carryRevenue(rendered);
    expect(group("Tick & Tock").getByText("Delivery: Free")).toBeInTheDocument();
    expect(group("Tick & Tock").queryByText(/more for free delivery/)).toBeNull();
    expect(group("Carry Co.").getByText("Delivery: $5")).toBeInTheDocument();
    expect(group("Carry Co.").getByText("Add $21 more for free delivery")).toBeInTheDocument();
    expect(summaryRow("Delivery")).toHaveTextContent("$5");
    expect(summaryRow("Order total")).toHaveTextContent("$163");

    await user.click(main().getByRole("button", { name: "Place order" }));
    const order = newOrder(rendered)!;
    expect(order.shipments.find(({ storeId }) => storeId === "store-carry-co")!.deliveryFee).toBe(5);
    await waitFor(() => expect(location()).toBe(ROUTES.accountOrder(order.id)));
    expect(await screen.findByText("$163")).toBeInTheDocument();
    expect(carryRevenue(rendered) - before).toBe(34);
  });

  it("a variant line reads its quantity and takes its own stock", async () => {
    const user = setupUser();
    const toteStock = (rendered: Rendered) => {
      const tote = rendered.store.getState().items.find((item) => item.id === TOTE)!;
      return {
        v1: tote.variants!.find((variant) => variant.id === `${TOTE}-v1`)!.stockNum,
        total: tote.stockNum,
      };
    };
    const rendered = renderCheckout({
      cart: [
        { itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 1 },
        { itemId: TOTE, variantId: `${TOTE}-v4`, quantity: 1 },
      ],
    });
    await openCheckout();
    expect(step("3. Review").getByText("1 × $35")).toBeInTheDocument();
    expect(toteStock(rendered)).toEqual({ v1: 10, total: 25 });
    await user.click(main().getByRole("button", { name: "Place order" }));
    await waitFor(() => expect(newOrder(rendered)).toBeTruthy());
    // one of v1 and one of v4 left: the total follows the variants
    expect(toteStock(rendered)).toEqual({ v1: 9, total: 23 });
  });

  it("free over the threshold", async () => {
    renderCheckout({ cart: [{ itemId: TOTE, variantId: `${TOTE}-v1`, quantity: 2 }] });
    await openCheckout();
    expect(group("Carry Co.").getByText("Delivery: Free")).toBeInTheDocument();
    expect(group("Carry Co.").getByText("Free delivery on orders over $50")).toBeInTheDocument();
  });
});
