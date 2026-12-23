import { SEED_IMAGES } from "../seed/images";
import { SeedData } from "../seed/buildSeed";
import { knownStepId } from "../features/tour/stepIds";
import { NO_TOUR } from "../features/tour/tourSlice";
import type { TourPlace, TourState } from "../features/types";

// The data slices are saved in localStorage so a visitor's changes survive
// a refresh. Bump VERSION when the saved shape changes: older data is
// dropped, and the app says so once. A slice added since (reviews, tour) is
// optional instead, so a save from before it keeps the visitor's data.
export const STORAGE_KEY = "a-store-data";
const VERSION = 2;

export type PersistedState = SeedData;
interface SavedData extends Omit<PersistedState, "reviews" | "tour"> {
  version: number;
  reviews?: PersistedState["reviews"];
  tour?: TourState;
}

// The bundled seed pictures get a new hashed URL on every build, so they are
// saved by name ("seed:mug") and turned back into the current URL on load.
const SEED_PREFIX = "seed:";
const seedImageByName: Record<string, string> = SEED_IMAGES;
const seedNameByUrl = new Map(
  Object.entries(seedImageByName).map(([name, url]) => [url, name]),
);

// Only picture fields are translated: user text that happens to start with
// "seed:" (a name, an address line) must come back as typed.
const PICTURE_KEYS = ["image", "banner"];

const toSaved = (key: string, value: unknown) =>
  PICTURE_KEYS.includes(key) &&
  typeof value === "string" &&
  seedNameByUrl.has(value)
    ? `${SEED_PREFIX}${seedNameByUrl.get(value)}`
    : value;

const fromSaved = (key: string, value: unknown) =>
  PICTURE_KEYS.includes(key) &&
  typeof value === "string" &&
  value.startsWith(SEED_PREFIX)
    ? seedImageByName[value.slice(SEED_PREFIX.length)]
    : value;

// The shape, and the links the app relies on: who is signed in must be an
// account of that role, and every store must belong to a seller. The five
// original slices must all be there; reviews, when there, is a list.
const isValid = (data: Partial<SavedData>): data is SavedData => {
  if (
    data.version !== VERSION ||
    (data.reviews !== undefined && !Array.isArray(data.reviews)) ||
    !Array.isArray(data.accounts) ||
    !Array.isArray(data.stores) ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.orders) ||
    typeof data.session !== "object" ||
    data.session === null
  )
    return false;
  const idsOf = (role: string) =>
    new Set(
      (data.accounts ?? [])
        .filter((account) => account.role === role)
        .map(({ id }) => id),
    );
  const buyerIds = idsOf("buyer");
  const sellerIds = idsOf("seller");
  const { buyerId, sellerId } = data.session;
  return (
    (buyerId === null || buyerIds.has(buyerId)) &&
    (sellerId === null || sellerIds.has(sellerId)) &&
    data.stores.every(({ ownerId }) => sellerIds.has(ownerId))
  );
};

const isOptional = (value: unknown, type: "string" | "number") =>
  value === undefined || typeof value === type;

const isPlace = (place: unknown): place is TourPlace => {
  if (typeof place !== "object" || place === null) return false;
  const { step, startedAt, itemId, priceWas, orderId } = place as Partial<Record<keyof TourPlace, unknown>>;
  return (
    typeof step === "string" &&
    typeof startedAt === "number" &&
    isOptional(itemId, "string") &&
    isOptional(priceWas, "number") &&
    isOptional(orderId, "string")
  );
};

// A missing or broken tour counts as "never asked"; the rest of the save is
// kept.
const isTour = (tour: unknown): tour is TourState => {
  if (typeof tour !== "object" || tour === null) return false;
  const { place, isDone, isMuted, quietSince } = tour as Partial<Record<keyof TourState, unknown>>;
  return (
    (place === null || isPlace(place)) &&
    typeof isDone === "boolean" &&
    typeof isMuted === "boolean" &&
    (quietSince === null || typeof quietSince === "number")
  );
};

// A place at a step that has another name now is brought up to date. One this
// version doesn't know is dropped; the answers about the popup are kept.
const readTour = (tour: unknown): TourState => {
  if (!isTour(tour)) return NO_TOUR;
  if (!tour.place) return tour;
  const step = knownStepId(tour.place.step);
  if (step === tour.place.step) return tour;
  return { ...tour, place: step && { ...tour.place, step } };
};

// A saved string as the app's data, or undefined when it's broken or from
// an older version. Used on load and for another tab's saves.
export const parseSaved = (raw: string): PersistedState | undefined => {
  try {
    const data = JSON.parse(raw, fromSaved) as Partial<SavedData> | null;
    if (typeof data !== "object" || data === null || !isValid(data)) return undefined;
    const { accounts, stores, items, orders, reviews, tour } = data;
    const session = { ...data.session };
    // the old tour kept its state here
    delete (session as { tour?: unknown }).tour;
    return {
      accounts,
      session,
      stores,
      items,
      orders,
      reviews: reviews ?? [],
      tour: readTour(tour),
    };
  } catch {
    return undefined;
  }
};

// droppedOld: something was saved, but it's from an older version or broken
export const loadState = (): {
  state: PersistedState | undefined;
  droppedOld: boolean;
} => {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // blocked storage: start from the seed data
    return { state: undefined, droppedOld: false };
  }
  if (!raw) return { state: undefined, droppedOld: false };
  const state = parseSaved(raw);
  return { state, droppedOld: state === undefined };
};

// returns false when the browser refused to save (usually storage is full)
export const saveState = (state: PersistedState): boolean => {
  try {
    const { accounts, session, stores, items, orders, reviews, tour } = state;
    const data: SavedData = {
      version: VERSION,
      accounts,
      session,
      stores,
      items,
      orders,
      reviews,
      tour,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data, toSaved));
    return true;
  } catch {
    return false;
  }
};

export const clearState = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing saved, nothing to clear
  }
};
