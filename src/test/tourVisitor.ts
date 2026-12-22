import { vi } from "vitest";
import { setupStore } from "../app/store";
import { ROUTES } from "../constant/routes";
import { requestShipmentReturn } from "../features/buyerOrderActions";
import { addItemToCart, logInAs } from "../features/cartActions";
import { submitOrder } from "../features/checkoutActions";
import { approveShipmentReturn, packShipment, shipShipment } from "../features/fulfilmentActions";
import { addNewItem, updateItem } from "../features/itemSlice";
import { submitReview } from "../features/reviewActions";
import { nextPlace, settleTour, tourContext, Settled } from "../features/tour/settle";
import { PRODUCT_FILL, RETURN_FILL, REVIEW_FILL, tourSalePrice } from "../features/tour/fills";
import type { TourStepId } from "../features/tour/stepIds";
import { finishTour, setTourPlace, startTour } from "../features/tour/tourSlice";
import { BuyerAccount } from "../features/types";
import { toggleSaved } from "../features/wishlistActions";
import { fromFormFields } from "../pages/Seller/Products/productForm";
import { buildSeed } from "../seed/buildSeed";

// A visitor taking the guided tour on the real store with the real thunks.
// Each step has the act that ends it. Needs fake timers.
export const startVisitor = () => {
  const store = setupStore(buildSeed(Date.now()));
  store.dispatch(startTour({ at: Date.now() }));
  let pathname: string = ROUTES.home;
  let markers: string[] = [];

  const go = (path: string, ...shown: string[]) => {
    pathname = path;
    markers = shown;
  };
  const world = () => ({
    state: store.getState(),
    pathname,
    now: Date.now(),
    hasMarker: (name: string) => markers.includes(name),
  });
  const place = () => store.getState().tour.place!;
  const context = () => tourContext(place(), world());
  const apply = (settled: Settled) => {
    store.dispatch(settled.place ? setTourPlace(settled.place) : finishTour());
    return settled;
  };
  const settle = () => apply(settleTour(place(), world()));
  const next = () => apply(nextPlace(place(), world()));
  const ref = () => {
    const { order, shipment } = context();
    return { orderId: order!.id, shipmentId: shipment!.id };
  };
  const addProduct = (id = "item-tour", storeId = "store-tick-tock") =>
    store.dispatch(
      addNewItem(
        fromFormFields(
          { id, storeId, createdAt: Date.now() },
          { ...PRODUCT_FILL, compareAtPrice: "", category: "watches", sku: `T-${id}`, status: "active", options: [], variants: [] },
        ),
      ),
    );
  const orderAll = () => {
    const ahmed = store.getState().accounts.find(({ id }) => id === "acc-ahmed") as BuyerAccount;
    const result = store.dispatch(
      submitOrder({ shipTo: ahmed.addresses[0], paymentMethodId: ahmed.paymentMethods[0].id }),
    );
    if (!result.ok) throw new Error(result.reason);
    return result.order;
  };

  const acts: Record<TourStepId, () => unknown> = {
    "intro-sides": next,
    "intro-order": next,
    "intro-plan": next,
    "to-seller": () => go(ROUTES.seller),
    "pick-store": () => store.dispatch(logInAs("seller", "acc-mona")),
    todo: next,
    "open-products": () => go(ROUTES.sellerProducts),
    "add-product": () => go(ROUTES.sellerProductNew),
    "product-text": next,
    "product-price": next,
    "product-picture": next,
    "product-save": () => {
      addProduct();
      go(ROUTES.sellerProducts);
    },
    "change-price": () => {
      const item = context().item!;
      store.dispatch(updateItem({ ...item, price: tourSalePrice(item.price) }));
    },
    "to-shop": () => go(ROUTES.home),
    "log-in": () => store.dispatch(logInAs("buyer", "acc-ahmed")),
    search: () => go(ROUTES.search(), `product-card:${place().itemId}`),
    "open-product": () => go(ROUTES.product(place().itemId!)),
    "save-product": () => store.dispatch(toggleSaved(place().itemId!)),
    "add-to-cart": () => store.dispatch(addItemToCart(context().item!)),
    "open-cart": () => go(ROUTES.cart),
    "check-out": () => go(ROUTES.checkout),
    "address-payment": next,
    "place-order": () => go(ROUTES.accountOrder(orderAll().id)),
    "follow-order": next,
    "ship-to-seller": () => go(ROUTES.seller),
    "new-order": () => go(ROUTES.sellerOrder(place().orderId!)),
    pack: () => store.dispatch(packShipment(ref())),
    ship: () => store.dispatch(shipShipment(ref(), "Nile Express", "NE123456789")),
    "see-sale": () => go(ROUTES.seller),
    sales: next,
    "open-customers": () => go(ROUTES.sellerCustomers),
    customer: next,
    "open-settings": () => go(ROUTES.sellerStore),
    settings: next,
    "arrive-to-shop": () => go(ROUTES.home),
    "open-order": () => go(ROUTES.accountOrder(place().orderId!)),
    arrive: () => vi.advanceTimersByTime(30_000),
    review: () => store.dispatch(submitReview({ ...ref(), itemId: place().itemId!, ...REVIEW_FILL })),
    "ask-return": () => store.dispatch(requestShipmentReturn(ref(), RETURN_FILL)),
    "return-to-seller": () => go(ROUTES.seller),
    "return-came": () => go(ROUTES.sellerOrder(place().orderId!)),
    "approve-return": () => store.dispatch(approveShipmentReturn(ref())),
  };

  // one act, a second later, and where the tour is then (null: finished)
  const act = (): string | null => {
    vi.advanceTimersByTime(1_000);
    acts[place().step as TourStepId]();
    if (store.getState().tour.place) settle();
    return store.getState().tour.place?.step ?? null;
  };
  const walkTo = (step: TourStepId) => {
    while (place().step !== step) act();
  };

  return { store, go, world, place, context, settle, next, act, walkTo, addProduct, orderAll, ref };
};
