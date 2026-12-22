import { ROUTES } from "../constant/routes";
import {
  Account,
  BuyerAccount,
  Item,
  Order,
  PaymentMethod,
  Review,
  SellerAccount,
  SessionState,
  Store,
  TourState,
} from "../features/types";
import { NO_TOUR } from "../features/tour/tourSlice";
import { withVariantTotals } from "../features/variants";
import { SEED_BUYERS, SEED_ITEMS, SEED_STORES } from "./catalogue";
import { SEED_IMAGES } from "./images";
import { buildSeedOrders } from "./seedOrders";
import { buildSeedReviews } from "./seedReviews";

// what the saved slices hold
export interface SeedData {
  accounts: Account[];
  session: SessionState;
  stores: Store[];
  items: Item[];
  orders: Order[];
  reviews: Review[];
  tour: TourState;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// The starter data, with every time counted back from now. Each call makes
// new objects, so a reset never shares anything with the frozen state.
export const buildSeed = (now: number): SeedData => {
  const sellers: SellerAccount[] = SEED_STORES.map((store) => ({
    id: store.owner.id,
    role: "seller",
    name: store.owner.name,
    avatarColor: store.owner.avatarColor,
    createdAt: now - store.sinceDaysAgo * DAY_MS,
    // a first visit shows the last day and a half's orders as new
    notificationsSeenAt: now - 1.5 * DAY_MS,
    storeId: store.id,
  }));

  const buyers: BuyerAccount[] = SEED_BUYERS.map((buyer) => {
    const firstName = buyer.name.toLowerCase();
    const start = new Date(now);
    const cards: PaymentMethod[] = buyer.cards.map((card, index) => {
      // count months from now so the card is never expired
      const months =
        start.getFullYear() * 12 + start.getMonth() + card.monthsAhead;
      const method: PaymentMethod = {
        id: `pm-${firstName}-${card.declines ? "declines" : card.last4}`,
        kind: "card",
        brand: card.brand,
        last4: card.last4,
        expMonth: (months % 12) + 1,
        expYear: Math.floor(months / 12),
        isDefault: !buyer.codIsDefault && index === 0,
      };
      if (card.holder) method.holder = card.holder;
      if (card.nickname) method.nickname = card.nickname;
      if (card.declines) method.declines = true;
      return method;
    });
    return {
      id: buyer.id,
      role: "buyer",
      name: buyer.name,
      avatarColor: buyer.avatarColor,
      createdAt: now - 60 * DAY_MS,
      // a first visit shows the last week's deliveries as new
      notificationsSeenAt: now - 7 * DAY_MS,
      addresses: buyer.addresses.map(({ label, ...address }, index) => ({
        id: `addr-${firstName}-${label.toLowerCase()}`,
        label,
        name: buyer.name,
        ...address,
        isDefault: index === 0,
      })),
      paymentMethods: [
        ...cards,
        { id: "cod", kind: "cod", isDefault: buyer.codIsDefault },
      ],
      cart: [],
      wishlist: [...(buyer.wishlist ?? [])],
      recentlyViewed: [...(buyer.recentlyViewed ?? [])],
    };
  });

  const stores: Store[] = SEED_STORES.map((store) => ({
    id: store.id,
    ownerId: store.owner.id,
    name: store.name,
    slug: store.slug,
    tagline: store.tagline,
    description: store.description,
    logoLetter: store.logoLetter,
    logoColor: store.logoColor,
    since: now - store.sinceDaysAgo * DAY_MS,
    categoryFocus: store.categoryFocus,
    lowStockAt: 3,
    autoShip: true,
    deliveryFee: store.deliveryFee,
    freeDeliveryOver: store.freeDeliveryOver,
  }));

  // Options and variants are copied: the store freezes what it holds, and
  // the next call must not share it. Each item goes through
  // withVariantTotals, as itemSlice stores it.
  const items: Item[] = SEED_ITEMS.map(({ daysAgo, options, variants, ...rest }) => {
    const item: Item = {
      ...rest,
      image: SEED_IMAGES[rest.image],
      status: "active",
      createdAt: now - daysAgo * DAY_MS,
    };
    if (options) item.options = options.map((option) => ({ ...option, values: [...option.values] }));
    if (variants)
      item.variants = variants.map((variant) => ({ ...variant, values: [...variant.values] }));
    return withVariantTotals(item);
  });

  // each review's id goes on every line of its item in the shipment
  const orders = buildSeedOrders(now, items, buyers);
  const reviews = buildSeedReviews(orders, buyers);
  reviews.forEach(({ id, shipmentId, itemId }) =>
    orders
      .flatMap(({ shipments }) => shipments)
      .filter((shipment) => shipment.id === shipmentId)
      .flatMap(({ lines }) => lines)
      .filter((line) => line.itemId === itemId)
      .forEach((line) => {
        line.reviewId = id;
      }),
  );

  return {
    accounts: [...sellers, ...buyers],
    session: {
      buyerId: null,
      sellerId: null,
      guestCart: [],
      lastPath: { buyer: ROUTES.home, seller: ROUTES.seller },
    },
    stores,
    items,
    orders,
    reviews,
    tour: NO_TOUR,
  };
};

// computed once, so every slice starts from the same "now"
export const initialSeed: SeedData = buildSeed(Date.now());
