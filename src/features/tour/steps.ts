import type { RootState } from "../../app/store";
import { ROUTES, isSellerPath } from "../../constant/routes";
import { joinCart } from "../cart";
import { canRequestReturn } from "../returns";
import { selectBuyerAccounts, selectItemsById, selectReviewForLine } from "../selectors";
import { effectiveStatus } from "../shipmentStatus";
import type { BuyerAccount, Item, Order, Shipment, ShipmentStatus, TourPlace } from "../types";
import { hasVariants } from "../variants";
import { PRODUCT_FILL, RETURN_FILL, REVIEW_FILL, tourSalePrice } from "./fills";
import { TourProblem, checkoutProblem, productProblem, searchProblem } from "./problems";
import type { TourStepId } from "./stepIds";
import { TOUR_BUYER_ID, TOUR_SELLER_ID } from "./tourShipment";

// The guided tour's story: every step in order, with its text, the marked
// parts of the site it lights up, and what ends it. settle.ts walks it.

export { isTourStepId } from "./stepIds";
export type { TourStepId } from "./stepIds";

export type TourSide = "seller" | "buyer";

export interface TourWorld {
  state: RootState;
  pathname: string;
  now: number;
  hasMarker: (name: string) => boolean; // on the screen now
}

export interface TourContext extends TourWorld {
  place: TourPlace;
  item: Item | null;
  order: Order | null;
  shipment: Shipment | null;
}

export interface TourStep {
  id: TourStepId;
  part: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  kind: "look" | "do" | "form"; // form: usable fields and Next
  title: string;
  text: (c: TourContext) => string;
  trail: (c: TourContext) => string[]; // markers, first to furthest; [] = centred card
  page?: (c: TourContext) => string; // for Take me there
  account?: TourSide; // must be signed in as Mona / Ahmed
  needs?: "item" | "cart" | "order";
  isDone?: (c: TourContext) => boolean;
  isImpossible?: (c: TourContext) => boolean;
  isRequired?: true; // no Skip
  // What Next does on a step to do, when that isn't pressing what's lit:
  // nothing yet, going on without it, or putting the saved draft in the shop
  nextIs?: (c: TourContext) => "off" | "go-on" | "make-active" | null;
  isAway?: true; // its page was left: Take me there at once
  // The step to go back to, when this one can't be done where the visitor is
  backTo?: (c: TourContext) => TourStepId | null;
  // Where the step is looked back at, when that isn't `page`: the page it
  // starts from. Null: what it was about is gone, so no page is opened.
  seenFrom?: (c: TourContext) => string | null;
  problem?: (c: TourContext) => TourProblem | null; // said and lit instead, while there is one
  form?: {
    id: (c: TourContext) => string;
    fields: (c: TourContext) => string[]; // the ones that must be filled in; an optional one isn't here
    fill?: (c: TourContext) => Record<string, unknown>;
  };
}

export const TOUR_PARTS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: "Open shop",
  2: "Go shopping",
  3: "Ship it",
  4: "While it travels",
  5: "It arrives",
  6: "Wrap up",
};

// What the card says when a step can't simply go on. The keys are settle.ts's.
export const TOUR_NOTICES = {
  "product-gone": "Your product can't be bought any more, so this starts with a new one.",
  "cart-gone": "The product isn't in the cart any more, so add it again.",
  "order-gone": "The order is gone, so buy the product again.",
} as const;

// Beside a step the visitor looks back at
export const TOUR_DONE_TEXT = "You've done this one.";

// Added to the first card, on computers
export const TOUR_KEYS_TEXT = "The left and right arrow keys work too.";

export const TOUR_LOST_TEXT = "What you need for this isn't on the screen. Take me there opens its page.";

export const TOUR_ACCOUNT: Record<TourSide, { title: string; text: string; button: string }> = {
  seller: {
    title: "This part is Mona's",
    text: "The tour runs the store Tick & Tock as Mona.",
    button: "Use Mona's store",
  },
  buyer: {
    title: "This part is Ahmed's",
    text: "The tour shops as Ahmed.",
    button: "Use Ahmed's account",
  },
};

// -----------------
// Reading the context
// -----------------
// the ids are in the place from the moment the product and order are found
const itemId = (c: TourContext) => c.place.itemId ?? "";
const orderId = (c: TourContext) => c.place.orderId ?? "";
const shipmentId = (c: TourContext) => c.shipment?.id ?? "";
const itemName = (c: TourContext) => c.item?.name ?? "your product";
const orderNumber = (c: TourContext) => c.order?.number ?? "";

// as the router matches: any case, with or without a slash at the end
const plainPath = (path: string) => path.toLowerCase().replace(/\/+$/, "") || "/";
export const isAt = (c: Pick<TourContext, "pathname">, path: string) => plainPath(c.pathname) === plainPath(path);
const onSellerSide = (c: TourContext) => isSellerPath(c.pathname);
const onShopSide = (c: TourContext) => !onSellerSide(c);
const onItemPage = (c: TourContext) => c.item !== null && isAt(c, ROUTES.product(c.item.id));

const hasItem = (c: TourContext) => c.item !== null;
const hasOrder = (c: TourContext) => c.order !== null;
const statusIn = (c: TourContext, statuses: ShipmentStatus[]) =>
  c.shipment !== null && statuses.includes(effectiveStatus(c.shipment, c.now));

// The buying steps are over once the order exists, however it was placed:
// nobody is asked to buy the product a second time
const boughtOr = (isDone: (c: TourContext) => boolean) => (c: TourContext) => hasOrder(c) || isDone(c);

const hasArrived = (c: TourContext) =>
  c.shipment !== null && !statusIn(c, ["placed", "packed", "shipped"]);

// Ahmed himself, whoever is signed in: another shopper's cart isn't the tour's
const tourBuyer = (c: TourContext): BuyerAccount | undefined =>
  selectBuyerAccounts(c.state).find(({ id }) => id === TOUR_BUYER_ID);

const orderable = (c: TourContext) =>
  joinCart(tourBuyer(c)?.cart ?? [], selectItemsById(c.state)).filter(({ orderableNum }) => orderableNum > 0);

// A line that can't be ordered doesn't count: with options, the one in the
// cart can sell out while another is still for sale, and Checkout is off then
export const isInTourCart = (c: TourContext): boolean =>
  c.item !== null && orderable(c).some(({ item }) => item.id === c.item?.id);

const ordersOtherItems = (c: TourContext) => orderable(c).some(({ item }) => item.id !== itemId(c));

// Too late to ask, or asked already. Before the parcel arrives it's only early.
const cantAskReturn = (c: TourContext) =>
  c.shipment !== null && hasArrived(c) && !canRequestReturn(c.shipment, c.now);

// answered already, or it can't be asked for any more
const hasNothingToAnswer = (c: TourContext) => cantAskReturn(c) && !statusIn(c, ["return-requested"]);

// -----------------
// Shared words and trails
// -----------------
// phones show one word on the switch
const TO_SELLING = "Press Switch to selling (just Sell on a small screen).";
const TO_SHOPPING = "Press Switch to shopping (just Shop on a small screen).";

// only phones have the menu button; its drawer holds the same links
const pressLink = (c: TourContext, label: string) =>
  c.hasMarker("menu-button") ? `Press the menu button, then ${label}.` : `Press ${label} in the menu.`;

const modeSwitch = () => ["mode-switch"];
const navLink = (name: string) => () => ["menu-button", `nav:${name}`];
const notification = (c: TourContext, kind: string) => `notification:${shipmentId(c)}:${kind}`;

const secondsLeft = ({ shipment, now }: TourContext) => {
  if (shipment?.deliverAt === undefined) return "soon";
  const seconds = Math.max(1, Math.ceil((shipment.deliverAt - now) / 1000));
  // one digit takes the room of two, so the count doesn't move the lines
  return `in about ${String(seconds).padStart(2, "\u2007")} ${seconds === 1 ? "second" : "seconds"}`;
};

// The review and the return have no button until then: the parcel's line is
// lit meanwhile, and Next waits
const waitForParcel = (c: TourContext) =>
  hasArrived(c) ? "" : `This has to wait for the parcel, which arrives ${secondsLeft(c)}. `;
const onceArrived = (trail: (c: TourContext) => string[]) => (c: TourContext) =>
  hasArrived(c) ? trail(c) : [`tracker:${shipmentId(c)}`];
const offUntilArrived = (c: TourContext) => (hasArrived(c) ? null : "off");

// with options, each variant has its own price and stock instead
const hasPriceField = ({ hasMarker }: TourContext) => hasMarker("product-price");
// what the product's page must have
export const productFields = (c: TourContext): string[] =>
  ["name", "description", ...(hasPriceField(c) ? ["price", "stockNum"] : []), "status"];

// an ordered cart is empty, and checkout has nothing to show
const unlessOrdered = (path: string) => (c: TourContext) => (hasOrder(c) ? null : path);

// -----------------
// The steps
// -----------------
export const TOUR_STEPS: TourStep[] = [
  {
    id: "intro-sides", part: 0, kind: "look",
    title: "One site, two sides",
    text: () => "A-Store is a shop and a seller centre in one. The shop has the blue bar, the seller centre the purple one.",
    trail: () => [],
  },
  {
    id: "intro-order", part: 0, kind: "look",
    title: "The path of an order",
    text: () => "A shopper buys something. The store packs it and ships it. It arrives, and sometimes it's returned. You'll do all of it, from both sides.",
    trail: () => [],
  },
  {
    id: "intro-plan", part: 0, kind: "look",
    title: "The plan",
    text: () => `Six short parts: ${Object.values(TOUR_PARTS).join(", ")}. You'll run the store Tick & Tock as Mona, and shop as Ahmed.`,
    trail: () => [],
  },

  // 1. Open shop
  {
    id: "to-seller", part: 1, kind: "do",
    title: "Go to the seller side",
    text: () => `Every store is run from the seller centre. ${TO_SELLING}`,
    trail: modeSwitch,
    page: () => ROUTES.seller,
    seenFrom: () => ROUTES.home,
    isDone: onSellerSide,
  },
  {
    id: "pick-store", part: 1, kind: "do", isRequired: true,
    title: "Pick Tick & Tock",
    text: () => "Press Tick & Tock to run it as Mona. This is a demo, so there's no password.",
    trail: () => ["pick-store:store-tick-tock"],
    page: () => ROUTES.seller,
    seenFrom: () => null,
    account: "seller",
    isDone: ({ state }) => state.session.sellerId === TOUR_SELLER_ID,
  },
  {
    id: "todo", part: 1, kind: "look",
    title: "What needs doing",
    text: () => "To do counts what's waiting for you: orders to pack and ship, late ones, return requests, and products that are low on stock or sold out. Each one opens its list.",
    trail: () => ["todo"],
    page: () => ROUTES.seller,
    account: "seller",
  },
  {
    id: "open-products", part: 1, kind: "do",
    title: "Open Products",
    text: (c) => `Everything the store sells is in one list. ${pressLink(c, "Products")}`,
    trail: navLink("products"),
    page: () => ROUTES.sellerProducts,
    account: "seller",
    isDone: (c) => isAt(c, ROUTES.sellerProducts) || isAt(c, ROUTES.sellerProductNew),
  },
  {
    id: "add-product", part: 1, kind: "do",
    title: "Add a product",
    text: () => "You'll follow one product through the whole tour. Press Add product to make it.",
    trail: () => ["add-product"],
    page: () => ROUTES.sellerProducts,
    account: "seller",
    isDone: (c) => isAt(c, ROUTES.sellerProductNew),
  },
  {
    id: "product-form", part: 1, kind: "form", isRequired: true,
    title: "Fill in the product",
    text: (c) => hasPriceField(c)
      ? "It needs a name, a description, a price and how many are in stock. The picture is optional."
      : "It needs a name and a description, and each variant a price and a stock. The picture is optional.",
    trail: () => ["product-form"],
    page: () => ROUTES.sellerProductNew,
    account: "seller",
    isDone: hasItem,
    form: {
      id: () => "product",
      fields: productFields,
      fill: () => ({ ...PRODUCT_FILL, status: "active" }),
    },
    problem: productProblem,
  },
  {
    id: "product-save", part: 1, kind: "do", isRequired: true,
    title: "Save it",
    text: () => "Category and SKU are already filled in, and the status Active puts it in the shop. Press Save.",
    trail: () => ["product-save"],
    page: () => ROUTES.sellerProductNew,
    account: "seller",
    isDone: hasItem,
    // what was filled in is gone with the page
    backTo: (c) => (isAt(c, ROUTES.sellerProductNew) ? null : "product-form"),
    problem: productProblem,
  },
  {
    id: "change-price", part: 1, kind: "do",
    title: "Change its price",
    text: () => "You can change a price right here in the list. Type a new one, then press Next or Enter.",
    trail: (c) => [`price:${itemId(c)}`],
    page: () => ROUTES.sellerProducts,
    account: "seller",
    needs: "item",
    isDone: ({ item, place }) => item !== null && item.price !== place.priceWas,
    // each variant has its own price then, and the list has no price to edit
    isImpossible: ({ item }) => item !== null && hasVariants(item),
    form: {
      id: (c) => `price:${itemId(c)}`,
      fields: () => ["price"],
      fill: ({ item }) => ({ price: item ? String(tourSalePrice(item.price)) : "" }),
    },
  },

  // 2. Go shopping
  {
    id: "to-shop", part: 2, kind: "do",
    title: "Go to the shop",
    text: () => `Your product is on sale. Now find it as a shopper. ${TO_SHOPPING}`,
    trail: modeSwitch,
    page: () => ROUTES.home,
    seenFrom: () => ROUTES.sellerProducts,
    needs: "item",
    isDone: boughtOr(onShopSide),
  },
  {
    id: "log-in", part: 2, kind: "do", isRequired: true,
    title: "Log in as Ahmed",
    // the icon first: phones show the button without its label
    text: () => "Press the person icon in the bar, then Log in from its menu, and pick Log in as Ahmed.",
    trail: () => ["account-button", "menu-login", `account:${TOUR_BUYER_ID}`],
    page: () => ROUTES.home,
    account: "buyer",
    needs: "item",
    isDone: boughtOr(({ state }) => state.session.buyerId === TOUR_BUYER_ID),
  },
  {
    id: "search", part: 2, kind: "do",
    title: "Search for your product",
    text: (c) => `Type ${itemName(c)} in the search box, then press Next or the search button.`,
    trail: () => ["site-search"],
    page: () => ROUTES.home,
    account: "buyer",
    needs: "item",
    isDone: boughtOr((c) =>
      onItemPage(c) || (hasItem(c) && isAt(c, ROUTES.search()) && c.hasMarker(`product-card:${itemId(c)}`))),
    problem: searchProblem,
    form: { id: () => "search", fields: () => ["query"], fill: (c) => ({ query: itemName(c) }) },
  },
  {
    id: "open-product", part: 2, kind: "do",
    title: "Open it",
    text: () => "There it is, the way shoppers see it. Press it to open its page.",
    trail: (c) => [`product-card:${itemId(c)}`],
    page: ({ item }) => ROUTES.search(item?.name),
    account: "buyer",
    needs: "item",
    isDone: boughtOr(onItemPage),
  },
  {
    id: "save-product", part: 2, kind: "do",
    title: "Save it for later",
    text: () => "Press Save, the button with the heart. It keeps the product in Ahmed's Saved list.",
    trail: () => ["save-product"],
    page: (c) => ROUTES.product(itemId(c)),
    account: "buyer",
    needs: "item",
    isDone: boughtOr((c) => hasItem(c) && (tourBuyer(c)?.wishlist ?? []).includes(itemId(c))),
  },
  {
    id: "add-to-cart", part: 2, kind: "do", isRequired: true,
    title: "Add it to the cart",
    text: () => "Press Add to cart. One is enough.",
    trail: () => ["add-to-cart"],
    page: (c) => ROUTES.product(itemId(c)),
    account: "buyer",
    needs: "item",
    isDone: boughtOr(isInTourCart),
  },
  {
    id: "open-cart", part: 2, kind: "do",
    title: "Open the cart",
    text: () => "The number on the cart is how many things are in it. Press it to look inside.",
    trail: () => ["cart-button"],
    page: () => ROUTES.cart,
    account: "buyer",
    needs: "cart",
    isDone: boughtOr((c) => isAt(c, ROUTES.cart) || isAt(c, ROUTES.checkout)),
  },
  {
    id: "check-out", part: 2, kind: "do",
    title: "Check out",
    text: (c) =>
      `A shopper can change how many they want here. When you're ready, press Checkout.${
        ordersOtherItems(c) ? " The other items in the cart are ordered too." : ""
      }`,
    trail: () => ["checkout-button"],
    page: () => ROUTES.cart,
    seenFrom: unlessOrdered(ROUTES.cart),
    account: "buyer",
    needs: "cart",
    isDone: boughtOr((c) => isAt(c, ROUTES.checkout)),
  },
  {
    id: "address-payment", part: 2, kind: "look",
    title: "Address and payment",
    text: () => "Ship to and Pay with start from what Ahmed has saved. A shopper can pick another address or card here, or add a new one.",
    trail: () => ["checkout-details"],
    page: () => ROUTES.checkout,
    seenFrom: unlessOrdered(ROUTES.checkout),
    account: "buyer",
    needs: "cart",
    isDone: hasOrder,
    // nothing saved to look at: the next step has it put right
    isImpossible: (c) => checkoutProblem(c) !== null,
  },
  {
    id: "place-order", part: 2, kind: "do", isRequired: true,
    title: "Place the order",
    text: () => "Press Place order. This is a demo, so no payment is taken.",
    trail: () => ["place-order"],
    page: () => ROUTES.checkout,
    seenFrom: unlessOrdered(ROUTES.checkout),
    account: "buyer",
    needs: "cart",
    isDone: hasOrder,
    problem: checkoutProblem,
  },
  {
    id: "follow-order", part: 2, kind: "look",
    title: "Where to follow it",
    text: () => "This line shows how far the order is: Placed, Packed, Shipped, then Delivered. In an order from several stores, each store's part has its own line.",
    trail: (c) => [`tracker:${shipmentId(c)}`],
    page: (c) => ROUTES.accountOrder(orderId(c)),
    account: "buyer",
    needs: "order",
  },

  // 3. Ship it
  {
    id: "ship-to-seller", part: 3, kind: "do",
    title: "Back to your store",
    text: () => `The order is waiting at Tick & Tock. ${TO_SELLING}`,
    trail: modeSwitch,
    page: () => ROUTES.seller,
    seenFrom: (c) => ROUTES.accountOrder(orderId(c)),
    needs: "order",
    isDone: onSellerSide,
  },
  {
    id: "new-order", part: 3, kind: "do",
    title: "You have a new order",
    text: (c) => `Press the bell, then New order ${orderNumber(c)}.`,
    trail: (c) => ["bell", notification(c, "new-order")],
    page: (c) => ROUTES.sellerOrder(orderId(c)),
    account: "seller",
    needs: "order",
    isDone: (c) => hasOrder(c) && isAt(c, ROUTES.sellerOrder(orderId(c))),
  },
  {
    id: "pack", part: 3, kind: "do", isRequired: true,
    title: "Pack the order",
    text: () => "Press Mark packed once it's in the box. Ahmed sees it on the order's page.",
    trail: () => ["mark-packed"],
    page: (c) => ROUTES.sellerOrder(orderId(c)),
    account: "seller",
    needs: "order",
    isDone: (c) => hasOrder(c) && !statusIn(c, ["placed"]),
  },
  {
    id: "ship", part: 3, kind: "do", isRequired: true,
    title: "Ship it",
    text: () => "Press Mark shipped. The carrier and tracking number are already filled in, so press Mark shipped again to send it.",
    trail: () => ["mark-shipped", "ship-form"],
    page: (c) => ROUTES.sellerOrder(orderId(c)),
    account: "seller",
    needs: "order",
    isDone: (c) => hasOrder(c) && !statusIn(c, ["placed", "packed"]),
    form: { id: () => "ship", fields: () => ["trackingNo"] }, // opens filled in
  },

  // 4. While it travels
  {
    id: "see-sale", part: 4, kind: "do",
    title: "See the sale",
    text: (c) => `The parcel is on its way, so there's time to look around. ${pressLink(c, "Home")}`,
    trail: navLink("home"),
    page: () => ROUTES.seller,
    account: "seller",
    needs: "order",
    isDone: (c) => isAt(c, ROUTES.seller),
  },
  {
    id: "sales", part: 4, kind: "look",
    title: "Your sales",
    text: () => "Your sale is already counted in Revenue, Orders, Units sold and Average order. A seller can switch the period from Today up to All time.",
    trail: () => ["sales"],
    page: () => ROUTES.seller,
    account: "seller",
    needs: "order",
  },
  {
    id: "open-customers", part: 4, kind: "do",
    title: "Open Customers",
    text: (c) => `See who buys from the store. ${pressLink(c, "Customers")}`,
    trail: navLink("customers"),
    page: () => ROUTES.sellerCustomers,
    account: "seller",
    needs: "order",
    isDone: (c) => isAt(c, ROUTES.sellerCustomers),
  },
  {
    id: "customer", part: 4, kind: "look",
    title: "Who bought from you",
    text: () => "Here's Ahmed, with every order from this store added up. A customer's name opens their contact details and orders.",
    trail: () => [`customer:${TOUR_BUYER_ID}`],
    page: () => ROUTES.sellerCustomers,
    account: "seller",
    needs: "order",
  },
  {
    id: "open-settings", part: 4, kind: "do",
    title: "Open Store settings",
    text: (c) => `One more stop on this side. ${pressLink(c, "Store settings")}`,
    trail: navLink("store"),
    page: () => ROUTES.sellerStore,
    account: "seller",
    needs: "order",
    isDone: (c) => isAt(c, ROUTES.sellerStore),
  },
  {
    id: "settings", part: 4, kind: "look",
    title: "Fees and Auto-ship",
    text: () => "Set the delivery fee here, and the order total that makes delivery free. Auto-ship (demo) packs and ships new orders for you while you're signed out of the store.",
    trail: () => ["store-running"],
    page: () => ROUTES.sellerStore,
    account: "seller",
    needs: "order",
  },

  // 5. It arrives
  {
    id: "arrive-to-shop", part: 5, kind: "do",
    title: "Back to the shop",
    text: () => `See how the order looks to Ahmed now. ${TO_SHOPPING}`,
    trail: modeSwitch,
    page: () => ROUTES.home,
    seenFrom: () => ROUTES.sellerStore,
    needs: "order",
    isDone: onShopSide,
  },
  {
    id: "open-order", part: 5, kind: "do",
    title: "Open your order",
    text: () => "Shoppers hear about their parcels too. Press the bell, then the message about your order.",
    trail: (c) => ["bell", notification(c, "shipped"), notification(c, "delivered")],
    page: (c) => ROUTES.accountOrder(orderId(c)),
    account: "buyer",
    needs: "order",
    isDone: (c) => hasOrder(c) && isAt(c, ROUTES.accountOrder(orderId(c))),
  },
  {
    id: "arrive", part: 5, kind: "do",
    title: "Watch it arrive",
    // looked back at, it has arrived
    text: (c) => hasArrived(c)
      ? "The parcel has arrived, and the line has moved to Delivered."
      : `Nothing to press here. The parcel arrives ${secondsLeft(c)}, and the line moves to Delivered.`,
    trail: (c) => [`tracker:${shipmentId(c)}`],
    page: (c) => ROUTES.accountOrder(orderId(c)),
    account: "buyer",
    needs: "order",
    isDone: hasArrived,
    nextIs: () => "go-on",
  },
  {
    id: "review", part: 5, kind: "do",
    title: "Write a review",
    text: (c) => `${waitForParcel(c)}Press Write a review, pick the stars, then press Post review. It shows on the product's page.`,
    trail: onceArrived((c) => [`write-review:${shipmentId(c)}:${itemId(c)}`, "review-form"]),
    page: (c) => ROUTES.accountOrder(orderId(c)),
    account: "buyer",
    needs: "order",
    isDone: (c) => selectReviewForLine(c.state, shipmentId(c), itemId(c)) !== null,
    nextIs: offUntilArrived,
    form: { id: () => "review", fields: () => ["stars"], fill: () => ({ ...REVIEW_FILL }) },
  },
  {
    id: "ask-return", part: 5, kind: "do",
    title: "Ask to return it",
    text: (c) => `${waitForParcel(c)}Shoppers have 14 days to send something back. Press Request a return, pick a reason, then press Send request.`,
    trail: onceArrived((c) => [`request-return:${shipmentId(c)}`, "return-form"]),
    page: (c) => ROUTES.accountOrder(orderId(c)),
    account: "buyer",
    needs: "order",
    isDone: ({ shipment }) => shipment?.returnRequest !== undefined,
    isImpossible: cantAskReturn,
    nextIs: offUntilArrived,
    form: { id: () => "return", fields: () => ["reason"], fill: () => ({ ...RETURN_FILL }) },
  },

  // 6. Wrap up
  {
    id: "return-to-seller", part: 6, kind: "do",
    title: "Back to your store",
    text: () => `The store has to answer the request. ${TO_SELLING}`,
    trail: modeSwitch,
    page: () => ROUTES.seller,
    seenFrom: (c) => ROUTES.accountOrder(orderId(c)),
    needs: "order",
    isDone: onSellerSide,
    isImpossible: hasNothingToAnswer,
  },
  {
    id: "return-came", part: 6, kind: "do",
    title: "A return request came in",
    text: (c) => `Press the bell, then Return requested on ${orderNumber(c)}.`,
    trail: (c) => ["bell", notification(c, "return-requested")],
    page: (c) => ROUTES.sellerOrder(orderId(c)),
    account: "seller",
    needs: "order",
    isDone: (c) => hasOrder(c) && isAt(c, ROUTES.sellerOrder(orderId(c))),
    isImpossible: hasNothingToAnswer,
  },
  {
    id: "approve-return", part: 6, kind: "do",
    title: "Approve it",
    text: () => "Press Approve return, then Approve return again to confirm. The stock goes back on the shelf.",
    trail: () => ["approve-return", "approve-confirm"],
    page: (c) => ROUTES.sellerOrder(orderId(c)),
    account: "seller",
    needs: "order",
    isDone: (c) => statusIn(c, ["returned"]),
    isImpossible: hasNothingToAnswer,
  },
];
