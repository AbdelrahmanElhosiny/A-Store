import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouterIndex from "../../../../routes/Index";
import { ROUTES } from "../../../../constant/routes";
import { declineReturn, markPacked, markShipped } from "../../../../features/ordersSlice";
import { buildSeed } from "../../../../seed/buildSeed";
import { renderWithStore } from "../../../../test/renderWithStore";
import { liveOrder, sellerState } from "../../../../test/sellerState";

const KIDS = "Kids' digital watch";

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
// dialogs and toasts animate in and out
const finishTransitions = () => act(() => { vi.advanceTimersByTime(1000); });

// a seed order's id and its shipment from `storeId`, by the order's number
const orderOf = (number: string) => buildSeed(0).orders.find((o) => o.number === number)!;
const refOf = (number: string, storeId = "store-tick-tock") => {
  const order = orderOf(number);
  return { orderId: order.id, shipmentId: order.shipments.find((s) => s.storeId === storeId)!.id };
};

const renderOrder = async (sellerId: string, number: string, heading = `Order ${number}`) => {
  const rendered = renderWithStore(<RouterIndex />, {
    preloadedState: sellerState(sellerId, Date.now()),
    route: ROUTES.sellerOrder(orderOf(number).id),
  });
  await screen.findByRole("heading", { name: heading, level: 2 });
  const kidsStock = () => rendered.store.getState().items.find(({ name }) => name === KIDS)!.stockNum;
  return { ...rendered, kidsStock, user: setupUser() };
};
const head = () =>
  within(screen.getByRole("heading", { name: /^Order A-/, level: 2 }).closest("header")!);

it("another store's order is a 404", async () => {
  await renderOrder("acc-mona", "A-10002", "Page not found");
  expect(screen.queryByText("Canvas tote")).toBeNull();
});

it("shows only this store's shipment", async () => {
  await renderOrder("acc-laila", "A-10011");
  expect(document.title).toBe("Order A-10011 · A-Store");
  expect(screen.getByText("Scented candle")).toBeInTheDocument();
  expect(screen.queryByText("Crossbody sling")).toBeNull();
  expect(screen.getByRole("link", { name: "Omar" })).toHaveAttribute("href", ROUTES.sellerCustomer("acc-omar"));
  expect(screen.getByText("8 Corniche Road")).toBeInTheDocument();
  expect(screen.getByText("+20 100 000 0002")).toBeInTheDocument();
  expect(screen.getByText("Cash on delivery")).toBeInTheDocument();
  // packed: it can ship or be cancelled
  expect(head().getByText("To ship")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mark shipped" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel order" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark packed" })).toBeNull();
  // the status history, oldest first, as events
  const history = within(screen.getByRole("list", { name: "Status history" })).getAllByRole("listitem");
  expect(history.map((item) => item.firstChild?.textContent)).toEqual(["Placed", "Packed"]);
});

it("pack then ship", async () => {
  const { user } = await renderOrder("acc-mona", "A-10013");
  expect(head().getByText("Late")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Mark packed" }));
  expect(await screen.findByText("Order A-10013 marked as packed")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark packed" })).toBeNull();
  // the next step takes the focus from the button that went
  finishTransitions();
  expect(screen.getByRole("button", { name: "Mark shipped" })).toHaveFocus();

  await user.click(screen.getByRole("button", { name: "Mark shipped" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByRole("radio", { name: "Nile Express" })).toBeChecked();
  const field = dialog.getByRole("textbox", { name: "Tracking number" }) as HTMLInputElement;
  expect(field.value).toMatch(/^NE\d{9}$/);
  const digits = field.value.slice(2);

  await user.click(dialog.getByRole("radio", { name: "Delta Post" }));
  expect(field.value).toMatch(/^DP\d{9}$/);
  expect(field.value.slice(2)).toBe(digits);

  await user.clear(field);
  await user.click(dialog.getByRole("button", { name: "Mark shipped" }));
  expect(await dialog.findByText("Enter a tracking number")).toBeInTheDocument();
  expect(field).toHaveFocus();
  await user.type(field, "dp-12");
  await user.click(dialog.getByRole("button", { name: "Mark shipped" }));
  expect(await dialog.findByText("Use 6 to 20 letters and digits")).toBeInTheDocument();

  await user.clear(field);
  await user.type(field, " dp123456789 ");
  await user.click(dialog.getByRole("button", { name: "Mark shipped" }));
  expect(await screen.findByText("Order A-10013 marked as shipped")).toBeInTheDocument();
  finishTransitions();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Mark delivered" })).toHaveFocus();
  expect(screen.getByText("Delta Post")).toBeInTheDocument();
  expect(screen.getByText("DP123456789")).toBeInTheDocument();
  expect(screen.getByText(/^Arrives about /)).toBeInTheDocument();
  expect(head().queryByText("Late")).toBeNull();

  await user.click(screen.getByRole("button", { name: "Mark delivered" }));
  expect(await screen.findByText("Order A-10013 marked as delivered")).toBeInTheDocument();
  expect(head().getByText("Delivered")).toBeInTheDocument();
  expect(screen.queryByText(/^Arrives about /)).toBeNull();
  expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
});

it("a shipped parcel turns Delivered by itself", async () => {
  const { user } = await renderOrder("acc-mona", "A-10013");
  await user.click(screen.getByRole("button", { name: "Mark packed" }));
  await user.click(screen.getByRole("button", { name: "Mark shipped" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "Mark shipped" }));
  finishTransitions();
  expect(head().getByText("Shipped")).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(30_000); });
  expect(head().getByText("Delivered")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
});

it("cancel restocks", async () => {
  const { user, kidsStock } = await renderOrder("acc-mona", "A-10013");
  expect(kidsStock()).toBe(30);
  await user.click(screen.getByRole("button", { name: "Cancel order" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(
    dialog.getByText("The buyer sees it as cancelled and the stock goes back. This can't be undone."),
  ).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Keep order" })).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Cancel order" }));
  expect(await screen.findByText("Order A-10013 cancelled. The stock is back.")).toBeInTheDocument();
  finishTransitions();
  expect(head().getByText("Cancelled")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Mark / })).toBeNull();
  expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Order A-10013", level: 2 })).toHaveFocus();
  expect(kidsStock()).toBe(32);
});

it("re-renders after an outside move", async () => {
  const { store } = await renderOrder("acc-mona", "A-10013");
  expect(screen.getByRole("button", { name: "Mark packed" })).toBeInTheDocument();
  act(() => { store.dispatch(markPacked({ ...refOf("A-10013"), at: Date.now() })); });
  expect(screen.getByRole("button", { name: "Mark shipped" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark packed" })).toBeNull();
});

it("a stale dialog warns", async () => {
  const { store, user, kidsStock } = await renderOrder("acc-mona", "A-10013");
  await user.click(screen.getByRole("button", { name: "Cancel order" }));
  const dialog = within(await screen.findByRole("dialog"));
  const ref = refOf("A-10013");
  act(() => {
    store.dispatch(markPacked({ ...ref, at: Date.now() }));
    store.dispatch(markShipped({ ...ref, at: Date.now(), carrier: "Nile Express", trackingNo: "NE123456789" }));
  });
  await user.click(dialog.getByRole("button", { name: "Cancel order" }));
  expect(await screen.findByText("This order has moved on since you opened it.")).toBeInTheDocument();
  expect(kidsStock()).toBe(30);
  finishTransitions();
  expect(head().getByText("Shipped")).toBeInTheDocument();
});

it("delivery row", async () => {
  const order = liveOrder(Date.now() - 60_000, [
    {
      storeId: "store-carry-co",
      deliveryFee: 5,
      lines: [
        {
          itemId: "item-cc-canvas-tote",
          name: "Canvas tote",
          variantId: "item-cc-canvas-tote-v1",
          variantLabel: "Standard / Natural",
          price: 29,
          quantity: 1,
        },
      ],
    },
  ]);
  const state = sellerState("acc-karim", Date.now());
  renderWithStore(<RouterIndex />, {
    preloadedState: { ...state, orders: [...state.orders!, order] },
    route: ROUTES.sellerOrder(order.id),
  });
  await screen.findByRole("heading", { name: "Order A-10014", level: 2 });
  const totals = within(screen.getByText("Delivery").closest("dl")!);
  expect(totals.getByText("Delivery").nextElementSibling).toHaveTextContent("$5");
  expect(totals.getByText("Total").nextElementSibling).toHaveTextContent("$34");
});

// -----------------
// Returns
// -----------------
// Karim's A-10007, with Ahmed's return request waiting
const renderReturn = async () => {
  const now = Date.now();
  const state = sellerState("acc-karim", now);
  const orders = state.orders!.map((order) =>
    order.number !== "A-10007"
      ? order
      : {
          ...order,
          shipments: order.shipments.map((shipment) => ({
            ...shipment,
            status: "return-requested" as const,
            history: [...shipment.history, { status: "return-requested" as const, at: now - 60_000, by: "buyer" as const }],
            returnRequest: { reason: "damaged" as const, note: "Strap torn", at: now - 60_000 },
          })),
        },
  );
  const rendered = renderWithStore(<RouterIndex />, {
    preloadedState: { ...state, orders },
    route: ROUTES.sellerOrder(orderOf("A-10007").id),
  });
  await screen.findByRole("heading", { name: "Order A-10007", level: 2 });
  const backpackStock = () =>
    rendered.store.getState().items.find(({ id }) => id === "item-cc-city-backpack")!.stockNum;
  return { ...rendered, backpackStock, user: setupUser() };
};
const returnBox = () => within(screen.getByRole("region", { name: "Return" }));
const historySteps = () =>
  within(screen.getByRole("list", { name: "Status history" }))
    .getAllByRole("listitem")
    .map((item) => item.firstChild?.textContent);

it("the return section", async () => {
  await renderReturn();
  expect(head().getByText("Return requested")).toBeInTheDocument();
  expect(returnBox().getByText("Return requested")).toBeInTheDocument();
  expect(returnBox().getByText("Arrived damaged")).toBeInTheDocument();
  expect(returnBox().getByText("“Strap torn”")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Approve return" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Decline return" })).toBeInTheDocument();
});

it("approve a return", async () => {
  const { user, backpackStock } = await renderReturn();
  expect(backpackStock()).toBe(8);
  await user.click(screen.getByRole("button", { name: "Approve return" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Approve this return?" }));
  expect(dialog.getByText("The order is marked Returned and the stock goes back.")).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Approve return" }));
  expect(await screen.findByText("Return for A-10007 approved. The stock is back.")).toBeInTheDocument();
  finishTransitions();
  expect(head().getByText("Returned")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Approve return" })).toBeNull();
  expect(backpackStock()).toBe(9);
});

it("decline a return", async () => {
  const { user, store, backpackStock } = await renderReturn();
  await user.click(screen.getByRole("button", { name: "Decline return" }));
  const dialog = within(await screen.findByRole("dialog"));
  const field = dialog.getByRole("textbox", { name: "Tell the buyer why" });
  await user.click(dialog.getByRole("button", { name: "Decline return" }));
  expect(await dialog.findByText("Enter a short reason")).toBeInTheDocument();
  await user.type(field, "no");
  await user.click(dialog.getByRole("button", { name: "Decline return" }));
  expect(await dialog.findByText("At least 5 characters")).toBeInTheDocument();
  await user.clear(field);
  await user.type(field, "Worn, tags removed");
  await user.click(dialog.getByRole("button", { name: "Decline return" }));
  expect(await screen.findByText("Return for A-10007 declined.")).toBeInTheDocument();
  finishTransitions();
  expect(head().getByText("Delivered")).toBeInTheDocument();
  expect(historySteps().slice(-2)).toEqual(["Return requested", "Return declined"]);
  expect(returnBox().getByText("“Worn, tags removed”")).toBeInTheDocument();
  const shipment = store.getState().orders.find(({ number }) => number === "A-10007")!.shipments[0];
  expect(shipment.returnRequest).toMatchObject({ declineNote: "Worn, tags removed" });
  expect(backpackStock()).toBe(8);
});

it("a stale approve warns", async () => {
  const { user, store, backpackStock } = await renderReturn();
  await user.click(screen.getByRole("button", { name: "Approve return" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Approve this return?" }));
  act(() => {
    store.dispatch(declineReturn({ ...refOf("A-10007", "store-carry-co"), at: Date.now(), note: "Worn, tags removed" }));
  });
  await user.click(dialog.getByRole("button", { name: "Approve return" }));
  expect(await screen.findByText("This order has moved on since you opened it.")).toBeInTheDocument();
  expect(backpackStock()).toBe(8);
});

// -----------------
// Reviews
// -----------------
const lineOf = (name: string) => within(screen.getByText(name).closest("li.line") as HTMLElement);

it("a reviewed line shows the review and Reply", async () => {
  await renderOrder("acc-karim", "A-10007");
  const backpack = lineOf("City backpack");
  expect(backpack.getByRole("img", { name: "5 out of 5 stars" })).toBeInTheDocument();
  expect(backpack.getByText("Ahmed")).toBeInTheDocument();
  expect(backpack.getByText("Fits a 14 inch laptop and still looks neat on the bike.")).toBeInTheDocument();
  expect(backpack.getByRole("button", { name: "Reply" })).toBeInTheDocument();
});

it("reply to a review", async () => {
  const { user, store } = await renderOrder("acc-karim", "A-10007");
  await user.click(lineOf("City backpack").getByRole("button", { name: "Reply" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Reply to Ahmed" }));
  const field = dialog.getByRole("textbox", { name: "Your reply" });
  expect(field).toHaveAttribute("maxlength", "500");
  expect(dialog.getByText("Your reply is public and locks the review.")).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Post reply" }));
  expect(await dialog.findByText("Write a reply")).toBeInTheDocument();
  await user.type(field, "x");
  await user.click(dialog.getByRole("button", { name: "Post reply" }));
  expect(await dialog.findByText("At least 2 characters")).toBeInTheDocument();
  await user.clear(field);
  await user.type(field, " Thanks, Ahmed! ");
  await user.click(dialog.getByRole("button", { name: "Post reply" }));
  expect(await screen.findByText("Reply posted")).toBeInTheDocument();
  finishTransitions();
  const backpack = lineOf("City backpack");
  expect(backpack.getByText("Reply from Carry Co.")).toBeInTheDocument();
  expect(backpack.getByText("Thanks, Ahmed!")).toBeInTheDocument();
  expect(backpack.queryByRole("button", { name: "Reply" })).toBeNull();
  // the Reply button is gone, and a delivered order has no next step: the heading
  expect(screen.getByRole("heading", { name: "Order A-10007", level: 2 })).toHaveFocus();
  expect(store.getState().reviews.find(({ id }) => id === "rev-A-10007-cc-1")!.reply?.text).toBe("Thanks, Ahmed!");
});

it("a replied review has no Reply; an unreviewed line shows nothing", async () => {
  await renderOrder("acc-mona", "A-10001");
  const watch = lineOf("Field watch, 38 mm");
  expect(watch.getByText("Reply from Tick & Tock")).toBeInTheDocument();
  expect(watch.getByText("Thank you, Ahmed. Glad it suits you.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
  cleanup();
  await renderOrder("acc-youssef", "A-10004");
  expect(screen.queryByRole("img", { name: /out of 5 stars/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
});
