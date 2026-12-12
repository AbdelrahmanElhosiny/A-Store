import { SEED_IMAGES } from "../seed/images";
import { SeedData } from "../seed/buildSeed";
import type { TourState } from "../features/types";

// The data slices are saved in localStorage so a visitor's changes survive
// a refresh. Bump VERSION when the saved shape changes: older data is
// dropped, and the app says so once. A slice added since (reviews) is
// optional instead, so a save from before it keeps the visitor's data.
export const STORAGE_KEY = "a-store-data";
const VERSION = 2;

export type PersistedState = SeedData;
interface SavedData extends Omit<PersistedState, "reviews"> {
  version: number;
  reviews?: PersistedState["reviews"];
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

// A tour that isn't one of TourState's shapes is dropped; the rest of the
// save is kept, since an absent tour only means "never started".
const isTour = (tour: unknown): tour is TourState => {
  if (typeof tour !== "object" || tour === null) return false;
  const { status, startedAt } = tour as { status?: unknown; startedAt?: unknown };
  return status === "active"
    ? typeof startedAt === "number"
    : status === "done" || status === "hidden";
};

// A saved string as the app's data, or undefined when it's broken or from
// an older version. Used on load and for another tab's saves.
export const parseSaved = (raw: string): PersistedState | undefined => {
  try {
    const data = JSON.parse(raw, fromSaved) as Partial<SavedData> | null;
    if (typeof data !== "object" || data === null || !isValid(data)) return undefined;
    const { accounts, stores, items, orders, reviews } = data;
    const { tour, ...rest } = data.session;
    const session = tour === undefined || isTour(tour) ? data.session : rest;
    return { accounts, session, stores, items, orders, reviews: reviews ?? [] };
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
    const { accounts, session, stores, items, orders, reviews } = state;
    const data: SavedData = {
      version: VERSION,
      accounts,
      session,
      stores,
      items,
      orders,
      reviews,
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
