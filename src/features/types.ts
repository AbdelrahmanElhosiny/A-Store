import { CategoryId } from "../constant/categories";

// The marketplace's data. The slices, the seed and saved data all use these,
// so no slice needs to import another just for a type.

// -----------------
// Accounts
// -----------------
export type Role = "buyer" | "seller";

export interface Address {
  id: string;
  label: string; // "Home", "Work"
  name: string; // who receives it
  line1: string;
  line2?: string;
  city: string;
  // strings: a number would drop leading zeros and "+"
  zipCode: string;
  phoneNum: string;
  isDefault: boolean;
}

export type CardBrand = "visa" | "mastercard" | "amex";

// A card keeps only what's safe to show: never the full number or the CVV
export interface PaymentMethod {
  id: string;
  kind: "card" | "cod";
  brand?: CardBrand;
  last4?: string;
  expMonth?: number;
  expYear?: number;
  holder?: string;
  nickname?: string;
  isDefault: boolean;
  // Stripe's always-declined test card (saved from 4000 0000 0000 0002).
  // Absent on every other card; it holds no digits of the number.
  declines?: true;
}

// one cart line; a variant of an item is a line of its own
export interface CartLine {
  itemId: string;
  variantId?: string;
  quantity: number;
}

interface AccountBase {
  id: string;
  role: Role;
  name: string;
  avatarColor: string; // a CSS colour (a token's value)
  createdAt: number;
  notificationsSeenAt: number;
}

export interface BuyerAccount extends AccountBase {
  role: "buyer";
  addresses: Address[];
  paymentMethods: PaymentMethod[];
  cart: CartLine[];
  wishlist: string[]; // item ids
  recentlyViewed: string[]; // item ids, newest first
}

export interface SellerAccount extends AccountBase {
  role: "seller";
  storeId: string;
}

export type Account = BuyerAccount | SellerAccount;

// Who is signed in, per mode. The mode itself comes from the address.
export interface SessionState {
  buyerId: string | null;
  sellerId: string | null;
  guestCart: CartLine[];
  // the last page in each mode, for the mode switch
  lastPath: { buyer: string; seller: string };
}

// -----------------
// The guided tour
// -----------------
// Where an unfinished tour is, and its own product and order once they exist
export interface TourPlace {
  step: string; // a TourStepId; checked against the list on load
  startedAt: number;
  itemId?: string;
  priceWas?: number; // the product's price when it was first saved
  orderId?: string;
}

export interface TourState {
  place: TourPlace | null;
  isDone: boolean;
  isMuted: boolean; // Don't show again
  quietSince: number | null; // last Later or Exit
}

// -----------------
// Stores and items
// -----------------
export interface Store {
  id: string;
  ownerId: string; // a seller account
  name: string;
  slug: string;
  tagline: string;
  description: string;
  logoLetter: string;
  logoColor: string; // a CSS colour (a token's value)
  banner?: string;
  since: number;
  categoryFocus: CategoryId;
  lowStockAt: number;
  autoShip: boolean;
  deliveryFee: number;
  freeDeliveryOver: number | null; // null: never free
}

export type ItemStatus = "active" | "draft" | "archived";

export interface ProductOption {
  name: string; // "Size"
  values: string[]; // ["S", "M", "L"]
}

export interface Variant {
  id: string;
  values: string[]; // one per option, in the options' order
  price: number;
  stockNum: number;
  sku: string;
}

export interface Item {
  id: string;
  storeId: string;
  category: CategoryId;
  name: string;
  description: string;
  price: number;
  compareAtPrice?: number; // the "was" price
  stockNum: number;
  // a URL: a bundled picture, or a data URL from the Add Item picker
  image?: string;
  status: ItemStatus;
  sku: string;
  createdAt: number;
  options?: ProductOption[];
  variants?: Variant[];
}

// -----------------
// Orders
// -----------------
export type ShipmentStatus =
  | "placed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "return-requested"
  | "returned";

export interface StatusEvent {
  status: ShipmentStatus;
  at: number;
  // who made the move; absent on older events and on the clock's
  by?: "buyer" | "seller";
}

export type ReturnReasonId = "changed-mind" | "damaged" | "not-as-described" | "wrong-item";

// The buyer's one return request for a shipment. A decline keeps it, with
// the seller's note, so the buyer can't ask again.
export interface ReturnRequest {
  reason: ReturnReasonId;
  note?: string;
  at: number;
  declinedAt?: number;
  declineNote?: string;
}

// the item as it was when ordered: the seller can change or remove it later
export interface OrderLine {
  itemId: string;
  variantId?: string;
  variantLabel?: string; // "M / Red"
  name: string;
  price: number;
  image?: string;
  quantity: number;
  reviewId?: string;
}

// the part of an order one store sends
export interface Shipment {
  id: string;
  storeId: string;
  lines: OrderLine[];
  status: ShipmentStatus;
  history: StatusEvent[];
  carrier?: string;
  trackingNo?: string;
  deliverAt?: number; // set when shipped; it arrives then
  deliveryFee: number;
  returnRequest?: ReturnRequest;
}

export interface Order {
  id: string;
  number: string; // "A-10001"
  buyerId: string; // a buyer account id (only signed-in buyers can order)
  placedAt: number;
  shipTo: Address;
  payment: { kind: "card" | "cod"; label: string };
  shipments: Shipment[];
  isSeed: boolean;
}

// -----------------
// Reviews
// -----------------
// One buyer's review of one item from one delivered shipment. It shows the
// buyer's account name only. The store's one reply locks it.
export interface Review {
  id: string;
  itemId: string;
  storeId: string;
  orderId: string;
  shipmentId: string;
  buyerId: string;
  authorName: string;
  stars: number; // 1 to 5
  text: string; // trimmed; may be empty
  createdAt: number;
  editedAt?: number;
  reply?: { text: string; at: number };
}

// { average: 0, count: 0 } when there are no reviews
export interface RatingSummary {
  average: number; // to one decimal
  count: number;
}
