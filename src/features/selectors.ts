import { createSelector } from "@reduxjs/toolkit";
import keyBy from "lodash/keyBy";
import sumBy from "lodash/sumBy";
import type { RootState } from "../app/store";
import { CATEGORIES, CategoryId } from "../constant/categories";
import { lineKey } from "./cart";
import { isOnSale, percentOff, priceRange } from "./pricing";
import { reviewForLine, summarizeRatings } from "./reviews";
import { countsAsSale } from "./shipmentStatus";
import {
  Address,
  BuyerAccount,
  Item,
  Order,
  PaymentMethod,
  RatingSummary,
  Review,
  SellerAccount,
  Shipment,
  Store,
} from "./types";

// Everything the pages read goes through these. The ones that build a new
// array or object are memoised, so the same state gives the same reference.

// -----------------
// Plain reads
// -----------------
const selectAccounts = (state: RootState) => state.accounts;
const selectSession = (state: RootState) => state.session;
const selectItems = (state: RootState) => state.items;
const selectOrders = (state: RootState) => state.orders;

// seed order, then sign-up order
export const selectStores = (state: RootState): Store[] => state.stores;

// -----------------
// Accounts and who is signed in
// -----------------
export const selectBuyerAccounts = createSelector(
  [selectAccounts],
  (accounts) =>
    accounts.filter(
      (account): account is BuyerAccount => account.role === "buyer",
    ),
);

export const selectSellerAccounts = createSelector(
  [selectAccounts],
  (accounts) =>
    accounts.filter(
      (account): account is SellerAccount => account.role === "seller",
    ),
);

export const selectActiveBuyer = createSelector(
  [selectBuyerAccounts, (state: RootState) => state.session.buyerId],
  (buyers, buyerId): BuyerAccount | null =>
    buyers.find(({ id }) => id === buyerId) ?? null,
);

export const selectActiveSeller = createSelector(
  [selectSellerAccounts, (state: RootState) => state.session.sellerId],
  (sellers, sellerId): SellerAccount | null =>
    sellers.find(({ id }) => id === sellerId) ?? null,
);

// the active seller's store
export const selectActiveStore = createSelector(
  [selectActiveSeller, selectStores],
  (seller, stores): Store | null =>
    (seller && stores.find(({ id }) => id === seller.storeId)) ?? null,
);

// -----------------
// Cart
// -----------------
// the signed-in buyer's cart, or the guest's
export const selectCart = createSelector(
  [selectActiveBuyer, selectSession],
  (buyer, session) => buyer?.cart ?? session.guestCart,
);

// total units
export const selectCartCount = createSelector([selectCart], (cart) =>
  sumBy(cart, "quantity"),
);

// -----------------
// Stores and items
// -----------------
export const selectItemsById = createSelector(
  [selectItems],
  (items): Record<string, Item> => keyBy(items, "id"),
);

export const selectStoresById = createSelector(
  [selectStores],
  (stores): Record<string, Store> => keyBy(stores, "id"),
);

// what buyers see: listed items, in stock or not
export const selectShopItems = createSelector([selectItems], (items) =>
  items.filter(({ status }) => status === "active"),
);

// one item for its product page: drafts and archived items aren't for sale
export const selectShopItem = (state: RootState, itemId: string): Item | null => {
  const item = selectItemsById(state)[itemId];
  return item?.status === "active" ? item : null;
};

export const selectStoreBySlug = (state: RootState, slug: string): Store | null =>
  selectStores(state).find((store) => store.slug === slug) ?? null;

// what buyers see of one store: its active items
export const selectStoreItems = createSelector(
  [selectShopItems, (_: RootState, storeId: string) => storeId],
  (items, storeId) => items.filter((item) => item.storeId === storeId),
);

// active items per category, sold out included
export const selectCategoryCounts = createSelector([selectShopItems], (items) => {
  const counts = Object.fromEntries(
    CATEGORIES.map(({ id }) => [id, 0]),
  ) as Record<CategoryId, number>;
  items.forEach(({ category }) => {
    counts[category] += 1;
  });
  return counts;
});

const NEW_ARRIVALS = 8;

// the store home's row: in stock, newest first
export const selectNewArrivals = createSelector([selectShopItems], (items) =>
  items
    .filter(({ stockNum }) => stockNum > 0)
    .sort(
      (a, b) =>
        b.createdAt - a.createdAt || a.name.localeCompare(b.name, "en"),
    )
    .slice(0, NEW_ARRIVALS),
);

const DEALS = 8;

// the store home's Deals row: in stock and on sale, biggest percentage first
export const selectDeals = createSelector([selectShopItems], (items) =>
  items
    .filter((item) => item.stockNum > 0 && isOnSale(item))
    .map((item) => ({
      item,
      off: percentOff(priceRange(item).min, item.compareAtPrice as number),
    }))
    .sort((a, b) => b.off - a.off || a.item.name.localeCompare(b.item.name, "en"))
    .slice(0, DEALS)
    .map(({ item }) => item),
);

// a store's own list: every status
export const selectItemsForStore = createSelector(
  [selectItems, (_: RootState, storeId: string) => storeId],
  (items, storeId) => items.filter((item) => item.storeId === storeId),
);

// keyed by lineKey: the item id, and "itemId:variantId" for each variant
export const selectStockById = createSelector([selectItems], (items) => {
  const stock: Record<string, number> = {};
  items.forEach((item) => {
    stock[item.id] = item.stockNum;
    item.variants?.forEach((variant) => {
      stock[lineKey({ itemId: item.id, variantId: variant.id })] =
        variant.stockNum;
    });
  });
  return stock;
});

// -----------------
// Orders
// -----------------
// newest first (a copy: the state itself can't be sorted)
export const selectAllOrders = createSelector([selectOrders], (orders) =>
  [...orders].sort((a, b) => b.placedAt - a.placedAt),
);

// Units on the lines of shipments that still count as sales (not cancelled
// or returned): the one counting rule for units sold, here for every store
// ("Best-selling") and in features/products.ts for one store's table.
export const countUnitsSold = (shipments: Shipment[]): Record<string, number> => {
  const units: Record<string, number> = {};
  shipments.forEach(({ status, lines }) => {
    if (!countsAsSale(status)) return;
    lines.forEach(({ itemId, quantity }) => {
      units[itemId] = (units[itemId] ?? 0) + quantity;
    });
  });
  return units;
};

export const selectUnitsSoldByItem = createSelector(
  [selectAllOrders],
  (orders): Record<string, number> =>
    countUnitsSold(orders.flatMap(({ shipments }) => shipments)),
);

export const selectOrdersForBuyer = createSelector(
  [selectAllOrders, (_: RootState, buyerId: string) => buyerId],
  (orders, buyerId) => orders.filter((order) => order.buyerId === buyerId),
);

// newest first
export const selectShipmentsForStore = createSelector(
  [selectAllOrders, (_: RootState, storeId: string) => storeId],
  (orders, storeId): { order: Order; shipment: Shipment }[] =>
    orders.flatMap((order) =>
      order.shipments
        .filter((shipment) => shipment.storeId === storeId)
        .map((shipment) => ({ order, shipment })),
    ),
);

// Only placed and packed shipments are waiting for the seller.
export const selectToShipCount = createSelector(
  [selectShipmentsForStore],
  (list): number => list.filter(({ shipment }) =>
    shipment.status === "placed" || shipment.status === "packed",
  ).length,
);

export const selectDefaultAddress = createSelector(
  [selectActiveBuyer],
  (buyer): Address | null => buyer?.addresses.find(({ isDefault }) => isDefault) ?? null,
);

// the active buyer's default way to pay (cash on delivery when no card is)
export const selectDefaultPaymentMethod = createSelector(
  [selectActiveBuyer],
  (buyer): PaymentMethod | null =>
    buyer?.paymentMethods.find(({ isDefault }) => isDefault) ?? null,
);

// -----------------
// Wishlist
// -----------------
const NO_IDS: string[] = [];

// the active buyer's raw list, newest first; a guest has none
export const selectWishlistIds = (state: RootState): string[] =>
  selectActiveBuyer(state)?.wishlist ?? NO_IDS;

export const selectIsSaved = (state: RootState, itemId: string): boolean =>
  selectWishlistIds(state).includes(itemId);

// Saved, in list order. Archived and draft items keep their id in the list
// (they may come back) but don't show; unknown ids are dropped.
export const selectSavedItems = createSelector(
  [selectWishlistIds, selectItemsById],
  (ids, byId): Item[] =>
    ids.flatMap((id) => (byId[id]?.status === "active" ? [byId[id]] : [])),
);

export const selectSavedCount = (state: RootState): number =>
  selectSavedItems(state).length;

// The active buyer's recently viewed items, newest first. Archived and draft
// items keep their id in the list but don't show; unknown ids are dropped.
export const selectRecentlyViewedAll = createSelector(
  [
    (state: RootState) => selectActiveBuyer(state)?.recentlyViewed ?? NO_IDS,
    selectItemsById,
  ],
  (ids, byId): Item[] =>
    ids.flatMap((id) => (byId[id]?.status === "active" ? [byId[id]] : [])),
);

export const selectRecentlyViewed = (state: RootState, excludeId?: string): Item[] => {
  const all = selectRecentlyViewedAll(state);
  return excludeId ? all.filter(({ id }) => id !== excludeId) : all;
};

// -----------------
// Reviews
// -----------------
export const selectReviews = (state: RootState): Review[] => state.reviews;

// newest first
export const selectReviewsForItem = createSelector(
  [selectReviews, (_: RootState, itemId: string) => itemId],
  (reviews, itemId): Review[] =>
    reviews
      .filter((review) => review.itemId === itemId)
      .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
);

export const selectReviewForLine = (state: RootState, shipmentId: string, itemId: string): Review | null =>
  reviewForLine(selectReviews(state), shipmentId, itemId);

const summarizeBy = (reviews: Review[], key: "itemId" | "storeId"): Record<string, RatingSummary> => {
  const groups: Record<string, Review[]> = {};
  reviews.forEach((review) => {
    (groups[review[key]] ??= []).push(review);
  });
  return Object.fromEntries(Object.entries(groups).map(([id, group]) => [id, summarizeRatings(group)]));
};

// rated items only: an item with no reviews has no entry
export const selectRatingsByItem = createSelector([selectReviews], (reviews) =>
  summarizeBy(reviews, "itemId"),
);

export const selectRatingsByStore = createSelector([selectReviews], (reviews) =>
  summarizeBy(reviews, "storeId"),
);
