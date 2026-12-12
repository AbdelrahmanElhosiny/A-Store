import { afterEach, beforeEach, expect, it, vi } from "vitest";
import resetDemoData from "../resetDemoData";
import { showNotification } from "../../features/notificationSlice";
import { markNotificationsSeen } from "../../features/accountsSlice";

// storage that is always full
vi.mock("../persist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../persist")>();
  return { ...actual, saveState: vi.fn(() => false) };
});

const WARNING =
  "Browser storage is full, so new changes won't survive a refresh. Smaller pictures or Reset demo data will free space.";

// The app's own store is the only one that saves: a fresh copy per test, so
// its once-only flag and its throttle start clean.
const freshAppStore = async () => {
  vi.resetModules();
  return (await import("../store")).default;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// A change to a saved slice, then the page's own message in the same step,
// as the product form does ("Smart watch added") right after saving.
const changeAndAnnounce = (store: Awaited<ReturnType<typeof freshAppStore>>, step: number, message: string) => {
  // the seen time only moves forward: each step is a new, later one
  store.dispatch(markNotificationsSeen({ accountId: "acc-ahmed", at: Date.now() + step * 60_000 }));
  store.dispatch(showNotification({ message }));
};

it("the storage-full warning wins over the page's own message, and shows once", async () => {
  const store = await freshAppStore();
  changeAndAnnounce(store, 1, "Product added");
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().notification.message).toBe(WARNING);
  expect(store.getState().notification.type).toBe("warning");

  // later saves fail too, but the warning isn't repeated
  await vi.advanceTimersByTimeAsync(1_000);
  changeAndAnnounce(store, 2, "Product added");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(store.getState().notification.message).toBe("Product added");
});

it("after Reset demo data the warning can show again", async () => {
  const store = await freshAppStore();
  changeAndAnnounce(store, 1, "Product added");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(store.getState().notification.message).toBe(WARNING);

  store.dispatch(resetDemoData(Date.now()));
  store.dispatch(showNotification({ message: "Demo data reset" }));
  changeAndAnnounce(store, 3, "Product added");
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().notification.message).toBe(WARNING);
});
